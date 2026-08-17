import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { RemoteChangeEntry, RemoteDraft } from "./types.js";
import type { RemoteClient } from "./client.js";
import type { SyncEntry, SyncStateStore, WorkspaceSyncState } from "./state.js";

/**
 * 双资源同步引擎（DEV-017 §7）。
 * - documents 组：读取同步（changes feed → 本地文件）
 * - drafts 组：写入工作区（本地内容 ↔ 服务器草稿，乐观锁）
 * 五态：synced / local-ahead / remote-ahead / conflict / deleted-remote
 */

/** 同步状态五态 */
export type SyncStatus = "synced" | "local-ahead" | "remote-ahead" | "conflict" | "deleted-remote";

/** 状态分类输入（无文件/无追踪用 null） */
export interface ClassifyStateInput {
    /** 本地当前内容（无文件 = null） */
    localContent: string | null;
    /** 上次同步点 etag（未追踪 = null） */
    syncedEtag: string | null;
    /** base 副本内容（无 = null） */
    baseContent: string | null;
    /** 远端当前 etag（远端不存在 = null） */
    remoteEtag: string | null;
}

/**
 * 五态分类（纯函数）。
 * - 远端已删（有追踪无远端）→ deleted-remote
 * - 无本地 → remote-ahead（待拉取）或 synced（双无）
 * - etag 一致：本地无改动 → synced，否则 local-ahead
 * - etag 不一致：本地无改动 → remote-ahead，有改动 → conflict
 */
export function classifyState(input: ClassifyStateInput): SyncStatus {
    const { localContent, syncedEtag, baseContent, remoteEtag } = input;
    if (remoteEtag === null) {
        if (syncedEtag !== null) return "deleted-remote";
        return localContent !== null ? "local-ahead" : "synced";
    }
    if (localContent === null) return "remote-ahead";
    if (syncedEtag === null) return "local-ahead";
    if (syncedEtag === remoteEtag) {
        if (baseContent !== null && localContent !== baseContent) return "local-ahead";
        return "synced";
    }
    if (baseContent !== null && localContent !== baseContent) return "conflict";
    return "remote-ahead";
}

/** 冲突记录（三选素材：base/local/remote 三方内容齐全） */
export interface ConflictRecord {
    key: string;
    resource: "document" | "draft";
    base: string;
    local: string;
    remote: string;
    remoteEtag: string;
    remoteRevision: number;
}

/** pull 结果 */
export interface PullResult {
    /** 已应用远端变更的资源 key */
    applied: string[];
    /** 需用户决策的冲突 */
    conflicts: ConflictRecord[];
    /** deleted-remote：本地文件已移入 .cmtx/trash（绝不静默删除） */
    deletedRemote: string[];
}

/** 冲突三选 */
export type ConflictChoice = "remote" | "local" | "copy";

/** 引擎配置 */
export interface SyncEngineConfig {
    client: RemoteClient;
    store: SyncStateStore;
    /** 用户工作区根（本地文件与 .cmtx/trash 所在处） */
    workspaceDir: string;
    /** slug → 本地文件路径（缺省：workspaceDir/<slug>.md） */
    localPathOf?: (slug: string) => string;
}

/** 同步引擎（工厂创建；文件系统为 node 原生实现） */
export interface SyncEngine {
    /** 拉取增量变更：origin 自滤；无本地改动直接应用；有改动记冲突；deleted-remote 移 .cmtx/trash */
    pull(): Promise<PullResult>;
    /** 冲突三选：remote=用远端覆盖；local=本地强推（经 drafts 写路径重建草稿）；copy=存冲突副本 */
    resolveConflict(record: ConflictRecord, choice: ConflictChoice): Promise<{ localPath: string; draft?: RemoteDraft }>;
    /** 草稿推送：draftId 空 → 创建；非空 → 乐观锁更新 */
    pushDraftPayload(payload: Record<string, unknown>, draftId: string | number | null, expectedRevision: number | null): Promise<RemoteDraft>;
}

/**
 * 创建同步引擎。
 * @example
 * const engine = createSyncEngine({ client, store, workspaceDir: "/repo" });
 * const { conflicts } = await engine.pull();
 */
export function createSyncEngine(config: SyncEngineConfig): SyncEngine {
    const { client, store, workspaceDir } = config;
    const localPathOf = config.localPathOf ?? ((slug: string) => join(workspaceDir, `${slug}.md`));

    function readLocal(path: string): string | null {
        if (!existsSync(path)) return null;
        return readFileSync(path, "utf-8");
    }

    function writeLocal(path: string, content: string): void {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content, "utf-8");
    }

    /** deleted-remote：移入 .cmtx/trash/（保留文件名，绝不静默删除——DEV-017 §7.3） */
    function moveToTrash(path: string): void {
        const name = path.split(/[\\/]/).pop() ?? "file.md";
        const trashDir = join(workspaceDir, ".cmtx", "trash");
        mkdirSync(trashDir, { recursive: true });
        renameSync(path, join(trashDir, `${Date.now()}-${name}`));
    }

    async function applyDocumentEntry(entry: RemoteChangeEntry, state: WorkspaceSyncState, result: PullResult): Promise<void> {
        const slug = entry.slug;
        if (!slug) return;
        const tracked = state.documents[slug];

        if (entry.type === "deleted") {
            if (tracked) {
                const local = localPathOf(slug);
                if (existsSync(local)) {
                    moveToTrash(local);
                    result.deletedRemote.push(slug);
                }
                delete state.documents[slug];
                store.deleteBase(slug);
            }
            return;
        }

        // upserted / promoted：远端新变更
        if (tracked && tracked.etag === entry.etag) return; // 远端无实质变化

        const localPath = localPathOf(slug);
        const localContent = readLocal(localPath);
        const baseContent = store.readBase(slug);
        const status = classifyState({
            localContent,
            syncedEtag: tracked?.etag ?? null,
            baseContent,
            remoteEtag: entry.etag ?? "unknown",
        });

        if (status === "conflict") {
            const doc = await client.getDocument(slug);
            result.conflicts.push({
                key: slug,
                resource: "document",
                base: baseContent ?? "",
                local: localContent ?? "",
                remote: doc.content ?? "",
                remoteEtag: doc.etag ?? entry.etag ?? "",
                remoteRevision: doc.revision ?? entry.revision ?? 0,
            });
            return;
        }

        // remote-ahead（含本地无改动/未追踪）：拉取应用
        const doc = await client.getDocument(slug);
        writeLocal(localPath, doc.content ?? "");
        store.writeBase(slug, doc.content ?? "");
        state.documents[slug] = { localPath, etag: doc.etag ?? entry.etag ?? "", revision: doc.revision, syncedAt: new Date().toISOString() };
        result.applied.push(slug);
    }

    return {
        async pull(): Promise<PullResult> {
            const state = store.load();
            const result: PullResult = { applied: [], conflicts: [], deletedRemote: [] };
            let cursor = state.cursor;
            let hasMore = true;
            let guard = 0;
            while (hasMore) {
                const feed = await client.getChanges(cursor, 200);
                for (const entry of feed.entries) {
                    if (entry.origin && entry.origin === client.origin) continue; // D8：自滤防推送回显
                    if (entry.resource === "document") {
                        await applyDocumentEntry(entry, state, result);
                    } else if (entry.resource === "draft" && entry.draftId !== undefined) {
                        const key = String(entry.draftId);
                        const tracked = state.drafts[key];
                        if (entry.type === "deleted") {
                            if (tracked) delete state.drafts[key];
                            store.deleteBase(`draft-${key}`);
                        } else if (!tracked || tracked.etag !== entry.etag) {
                            state.drafts[key] = {
                                localPath: tracked?.localPath ?? "",
                                etag: entry.etag ?? `r${entry.revision ?? 0}`,
                                revision: entry.revision ?? tracked?.revision ?? 0,
                                syncedAt: new Date().toISOString(),
                            };
                        }
                    }
                }
                cursor = feed.nextCursor;
                hasMore = feed.hasMore && ++guard <= 50; // guard 防御异常服务端无限分页
            }
            state.cursor = cursor;
            store.save(state);
            return result;
        },

        async resolveConflict(record: ConflictRecord, choice: ConflictChoice) {
            const localPath = record.resource === "document" ? localPathOf(record.key) : record.key;
            const state = store.load();

            if (choice === "copy") {
                const copyPath = `${localPath}.conflict-${Date.now()}.md`;
                writeLocal(copyPath, record.local);
                // 应用远端使状态收敛，用户内容保留在冲突副本
                writeLocal(localPath, record.remote);
                store.writeBase(record.key, record.remote);
                if (record.resource === "document") {
                    state.documents[record.key] = { localPath, etag: record.remoteEtag, revision: record.remoteRevision, syncedAt: new Date().toISOString() };
                }
                store.save(state);
                return { localPath };
            }

            if (choice === "remote") {
                writeLocal(localPath, record.remote);
                store.writeBase(record.key, record.remote);
                if (record.resource === "document") {
                    state.documents[record.key] = { localPath, etag: record.remoteEtag, revision: record.remoteRevision, syncedAt: new Date().toISOString() };
                }
                store.save(state);
                return { localPath };
            }

            // local：本地强推——documents 只读，按协议经 drafts 写路径重建草稿（重拉最新远端使本地状态收敛）
            writeLocal(localPath, record.remote);
            store.writeBase(record.key, record.remote);
            if (record.resource === "document") {
                state.documents[record.key] = { localPath, etag: record.remoteEtag, revision: record.remoteRevision, syncedAt: new Date().toISOString() };
            }
            store.save(state);
            const draft = await client.createDraft({ payload: { body: record.local } });
            return { localPath, draft };
        },

        async pushDraftPayload(payload: Record<string, unknown>, draftId: string | number | null, expectedRevision: number | null): Promise<RemoteDraft> {
            if (draftId === null || draftId === undefined) {
                const created = await client.createDraft({ payload });
                const state = store.load();
                state.drafts[String(created.draftId)] = {
                    localPath: state.drafts[String(created.draftId)]?.localPath ?? "",
                    etag: created.etag ?? `r${created.revision}`,
                    revision: created.revision,
                    syncedAt: new Date().toISOString(),
                };
                store.save(state);
                return created;
            }
            if (expectedRevision === null) {
                // 先读再写：获取当前 revision 作为乐观锁基准
                const current = await client.getDraft(draftId);
                expectedRevision = current.revision;
            }
            const updated = await client.updateDraft(draftId, { payload, expectedRevision });
            const state = store.load();
            state.drafts[String(draftId)] = {
                localPath: state.drafts[String(draftId)]?.localPath ?? "",
                etag: updated.etag ?? `r${updated.revision}`,
                revision: updated.revision,
                syncedAt: new Date().toISOString(),
            };
            store.save(state);
            return updated;
        },
    };
}

export type { SyncEntry };
