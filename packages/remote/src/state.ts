import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * 客户端同步状态存储（DEV-017 §7.1）。
 * 状态目录：`<workspace>/.cmtx/remote/<scope>/`（scope = base URL 的 sha256 前 8 位，多空间共存互不干扰）。
 * - state.json：slug/draftId → { localPath, etag, revision, syncedAt } + changes cursor
 * - base/<key>.md：上次同步点内容副本（三方合并的 base）
 */

/** 单资源同步条目 */
export interface SyncEntry {
    localPath: string;
    etag: string;
    revision: number;
    syncedAt: string;
}

/** 工作区同步状态 */
export interface WorkspaceSyncState {
    /** documents 组（key = slug，读取同步） */
    documents: Record<string, SyncEntry>;
    /** drafts 组（key = draftId 字符串，写入工作区） */
    drafts: Record<string, SyncEntry>;
    /** changes feed cursor（null = 未初始化，需全量拉取） */
    cursor: string | null;
}

/** 状态存储配置（workspaceDir = 用户工作区根） */
export interface SyncStateStoreConfig {
    workspaceDir: string;
    /** 服务端 base URL（自动计算 scope） */
    baseUrl: string;
}

/** 状态存储（状态目录读写 + base 副本管理） */
export interface SyncStateStore {
    /** 状态目录绝对路径 */
    readonly dir: string;
    /** scope 标识（base URL hash） */
    readonly scope: string;
    load(): WorkspaceSyncState;
    save(state: WorkspaceSyncState): void;
    writeBase(key: string, content: string): void;
    readBase(key: string): string | null;
    deleteBase(key: string): void;
}

/** 计算 scope：base URL sha256 前 8 位 hex（DEV-017 §7.1） */
export function scopeOf(baseUrl: string): string {
    return createHash("sha256").update(baseUrl).digest("hex").slice(0, 8);
}

/** 创建空状态 */
export function emptyState(): WorkspaceSyncState {
    return { documents: {}, drafts: {}, cursor: null };
}

/** key 转 base 副本安全文件名（slug 可含 /，draftId 可含数字） */
function baseFilename(key: string): string {
    return `${key.replaceAll("/", "__")}.md`;
}

/**
 * 创建状态存储。
 * @example
 * const store = createSyncStateStore({ workspaceDir: "/repo", baseUrl: "https://ew.example.com/remote/blog" });
 * const state = store.load();
 */
export function createSyncStateStore(config: SyncStateStoreConfig): SyncStateStore {
    const scope = scopeOf(config.baseUrl);
    const dir = join(config.workspaceDir, ".cmtx", "remote", scope);
    const statePath = join(dir, "state.json");
    const baseDir = join(dir, "base");

    function ensureDir(): void {
        mkdirSync(baseDir, { recursive: true });
    }

    return {
        dir,
        scope,
        load(): WorkspaceSyncState {
            try {
                const raw = readFileSync(statePath, "utf-8");
                const parsed = JSON.parse(raw) as Partial<WorkspaceSyncState>;
                return {
                    documents: parsed.documents ?? {},
                    drafts: parsed.drafts ?? {},
                    cursor: parsed.cursor ?? null,
                };
            } catch {
                return emptyState();
            }
        },
        save(state: WorkspaceSyncState): void {
            ensureDir();
            writeFileSync(statePath, JSON.stringify(state, null, 2), "utf-8");
        },
        writeBase(key: string, content: string): void {
            ensureDir();
            const p = join(baseDir, baseFilename(key));
            mkdirSync(dirname(p), { recursive: true });
            writeFileSync(p, content, "utf-8");
        },
        readBase(key: string): string | null {
            const p = join(baseDir, baseFilename(key));
            if (!existsSync(p)) return null;
            return readFileSync(p, "utf-8");
        },
        deleteBase(key: string): void {
            const p = join(baseDir, baseFilename(key));
            if (existsSync(p)) rmSync(p);
        },
    };
}
