// Copyright 2026 cc01cc (zeo)
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
    classifyState,
    createRemoteClient,
    createSyncEngine,
    createSyncStateStore,
    type ConflictRecord,
    type PullResult,
    type RemoteClient,
    type RemoteDraft,
    type SyncEngine,
    type SyncStateStore,
    type SyncStatus,
    type WorkspaceSyncState,
} from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { getRemoteBaseUrl, getRemoteOrigin, getRemoteToken } from "./config.js";
import { markdownToPayload, payloadToMarkdown } from "./markdown.js";

const logger = getModuleLogger("remote-session");

/** drafts 工作区本地文件目录（store.dir 下，与 state.json/base 同级隔离） */
export function draftWorkspaceDir(store: SyncStateStore): string {
    return join(store.dir, "workspace", "drafts");
}

/** draftId → 本地工作文件路径 */
export function draftLocalPath(store: SyncStateStore, draftId: string | number): string {
    return join(draftWorkspaceDir(store), `${String(draftId).replaceAll(/[^\w-]/gu, "_")}.md`);
}

/**
 * 远端工作区会话：组装协议 client + 状态 store + 同步引擎，
 * 对外提供 pull / 草稿读写 / 五态分类 / 状态变更事件。
 *
 * 生命周期：connect() 后可用；配置变更或 disconnect 后 dispose。
 */
export class RemoteSession implements vscode.Disposable {
    readonly client: RemoteClient;
    readonly store: SyncStateStore;
    readonly engine: SyncEngine;
    readonly baseUrl: string;
    readonly workspaceDir: string;

    private readonly changeEmitter = new vscode.EventEmitter<WorkspaceSyncState>();
    /** 同步状态变更（pull/push/冲突解决后触发，tree/status-bar 订阅刷新） */
    readonly onDidChangeState = this.changeEmitter.event;

    /** 最近一次 pull 的冲突（tree 标记 + resolveConflict 命令素材） */
    private pendingConflicts: ConflictRecord[] = [];

    private constructor(
        baseUrl: string,
        workspaceDir: string,
        client: RemoteClient,
        store: SyncStateStore,
        engine: SyncEngine,
    ) {
        this.baseUrl = baseUrl;
        this.workspaceDir = workspaceDir;
        this.client = client;
        this.store = store;
        this.engine = engine;
    }

    /** 从当前配置创建会话（baseUrl/PAT 缺失返回 null；manifest 握手失败抛错由调用方提示） */
    static async connect(context: vscode.ExtensionContext, workspaceDir: string): Promise<RemoteSession | null> {
        const baseUrl = getRemoteBaseUrl();
        if (!baseUrl) return null;
        const token = await getRemoteToken(context, baseUrl);
        if (!token) {
            logger.warn(`Remote baseUrl configured but PAT missing (scope dir would be ${baseUrl})`);
            return null;
        }
        const client = createRemoteClient({ baseUrl, token, origin: getRemoteOrigin(context) });
        await client.init();
        const store = createSyncStateStore({ workspaceDir, baseUrl });
        const engine = createSyncEngine({ client, store, workspaceDir });
        return new RemoteSession(baseUrl, workspaceDir, client, store, engine);
    }

    /** 当前同步状态快照 */
    get state(): WorkspaceSyncState {
        return this.store.load();
    }

    /** 最近 pull 的待决冲突 */
    get conflicts(): readonly ConflictRecord[] {
        return this.pendingConflicts;
    }

    /** 拉取增量（410 cursor_expired → 清空 cursor 全量重建一次；DEV-017 §7.4） */
    async pull(): Promise<PullResult> {
        let result: PullResult;
        try {
            result = await this.engine.pull();
        } catch (error) {
            if (error instanceof Error && "code" in error && (error as { code?: string }).code === "cursor_expired") {
                logger.warn("Changes cursor expired, resetting to full resync");
                const state = this.store.load();
                state.cursor = null;
                this.store.save(state);
                result = await this.engine.pull();
            } else {
                throw error;
            }
        }
        this.pendingConflicts = result.conflicts;
        if (result.applied.length > 0 || result.deletedRemote.length > 0 || result.conflicts.length > 0) {
            logger.info(
                `Pull: applied=${result.applied.length} conflicts=${result.conflicts.length} deletedRemote=${result.deletedRemote.length}`,
            );
        }
        this.changeEmitter.fire(this.store.load());
        return result;
    }

    /** 读取草稿远端列表（服务端 Admin 全量/member 本人，由 PAT 权限决定） */
    async listRemoteDrafts(): Promise<RemoteDraft[]> {
        const drafts: RemoteDraft[] = [];
        let cursor: string | undefined;
        let guard = 0;
        do {
            const page = await this.client.listDrafts({ cursor, limit: 100 });
            for (const d of page.data) drafts.push(d as RemoteDraft);
            cursor = page.hasMore ? page.nextCursor : undefined;
        } while (cursor !== undefined && ++guard <= 50);
        return drafts;
    }

    /** 打开草稿到本地工作文件（远端 payload → markdown 落盘；已存在且本地有改动时不覆盖，返回 false） */
    materializeDraft(draft: RemoteDraft): { path: string; written: boolean } {
        const path = draftLocalPath(this.store, draft.draftId);
        const key = String(draft.draftId);
        const state = this.store.load();
        const tracked = state.drafts[key];
        const base = this.store.readBase(`draft-${key}`);
        const local = existsSync(path) ? readFileSync(path, "utf-8") : null;

        const status = classifyState({
            localContent: local,
            syncedEtag: tracked?.etag ?? null,
            baseContent: base,
            remoteEtag: draft.etag ?? `r${draft.revision}`,
        });
        // 本地领先/冲突：不覆盖用户改动，直接打开现有文件
        if (status === "local-ahead" || status === "conflict") {
            return { path, written: false };
        }

        const markdown = payloadToMarkdown(draft.payload ?? {});
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, markdown, "utf-8");
        this.store.writeBase(`draft-${key}`, markdown);
        state.drafts[key] = {
            localPath: path,
            etag: draft.etag ?? `r${draft.revision}`,
            revision: draft.revision,
            syncedAt: new Date().toISOString(),
        };
        this.store.save(state);
        return { path, written: true };
    }

    /** 打开文档到本地（远端 content → <workspace>/<slug>.md；本地领先/冲突时不覆盖，返回 false） */
    async materializeDocument(slug: string): Promise<{ path: string; written: boolean }> {
        const doc = await this.client.getDocument(slug);
        const state = this.store.load();
        const tracked = state.documents[slug];
        const path = tracked?.localPath ?? join(this.workspaceDir, `${slug}.md`);
        const base = this.store.readBase(slug);
        const local = existsSync(path) ? readFileSync(path, "utf-8") : null;
        const status = classifyState({
            localContent: local,
            syncedEtag: tracked?.etag ?? null,
            baseContent: base,
            remoteEtag: doc.etag ?? null,
        });
        if (status === "local-ahead" || status === "conflict") {
            return { path, written: false };
        }
        const content = doc.content ?? "";
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content, "utf-8");
        this.store.writeBase(slug, content);
        state.documents[slug] = {
            localPath: path,
            etag: doc.etag ?? "",
            revision: doc.revision,
            syncedAt: new Date().toISOString(),
        };
        this.store.save(state);
        this.changeEmitter.fire(state);
        return { path, written: true };
    }

    /** 推送草稿文件内容（自动保存/手动保存共用；409 冲突抛 RemoteApiError 由调用方走冲突 UI） */
    async pushDraft(draftId: string | number, markdown: string): Promise<RemoteDraft> {
        const payload = markdownToPayload(markdown);
        const tracked = this.store.load().drafts[String(draftId)];
        const updated = await this.engine.pushDraftPayload(payload, draftId, tracked?.revision ?? null);
        this.store.writeBase(`draft-${draftId}`, markdown);
        this.changeEmitter.fire(this.store.load());
        return updated;
    }

    /** 计算 drafts 组五态（tree 图标数据源） */
    classifyDraft(draft: RemoteDraft | null, draftId: string | number): SyncStatus {
        const key = String(draftId);
        const tracked = this.store.load().drafts[key];
        const path = tracked?.localPath || draftLocalPath(this.store, draftId);
        const local = existsSync(path) ? readFileSync(path, "utf-8") : null;
        return classifyState({
            localContent: local,
            syncedEtag: tracked?.etag ?? null,
            baseContent: this.store.readBase(`draft-${key}`),
            remoteEtag: draft ? (draft.etag ?? `r${draft.revision}`) : null,
        });
    }

    /** 计算 documents 组五态（tree 图标数据源；remoteEtag 由调用方从 list/changes 供给） */
    classifyDocument(slug: string, remoteEtag: string | null): SyncStatus {
        const tracked = this.store.load().documents[slug];
        const localPath = tracked?.localPath ?? join(this.workspaceDir, `${slug}.md`);
        const local = existsSync(localPath) ? readFileSync(localPath, "utf-8") : null;
        return classifyState({
            localContent: local,
            syncedEtag: tracked?.etag ?? null,
            baseContent: this.store.readBase(slug),
            remoteEtag,
        });
    }

    /** 清理草稿本地追踪（promote/删除后：state + base + 本地文件入回收站由调用方处理） */
    untrackDraft(draftId: string | number): void {
        const state = this.store.load();
        delete state.drafts[String(draftId)];
        this.store.save(state);
        this.store.deleteBase(`draft-${draftId}`);
        this.changeEmitter.fire(state);
    }

    /** 标记冲突已解决并刷新 */
    notifyStateChanged(): void {
        this.changeEmitter.fire(this.store.load());
    }

    dispose(): void {
        this.changeEmitter.dispose();
    }
}
