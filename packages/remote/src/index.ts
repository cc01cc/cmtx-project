/**
 * @cmtx/remote — cmtx-remote 协议客户端核心库。
 * 远程 Markdown 工作区同步：协议客户端（manifest/documents/drafts/changes/images）、
 * 双资源五态同步状态机、.cmtx/remote 状态目录、diff3 冲突合并。
 * 纯 TS 零运行时依赖；服务端实现协议规范 DEV-017 即可接入。
 */

export { createRemoteClient, type RemoteClient } from "./client.js";
export { createSyncStateStore, emptyState, scopeOf, type SyncEntry, type SyncStateStore, type SyncStateStoreConfig, type WorkspaceSyncState } from "./state.js";
export { createSyncEngine, classifyState, type ClassifyStateInput, type ConflictChoice, type ConflictRecord, type PullResult, type SyncEngine, type SyncEngineConfig, type SyncStatus } from "./sync.js";
export { diff3Merge, type MergeResult } from "./merge.js";
export {
    PROTOCOL_NAME,
    PROTOCOL_VERSION,
    WELL_KNOWN_PATH,
    RemoteApiError,
    type Capability,
    type ChangesFeedResult,
    type CreateDraftOptions,
    type ListDraftsOptions,
    type PagedList,
    type PromoteDraftOptions,
    type RemoteChangeEntry,
    type RemoteClientConfig,
    type RemoteDocument,
    type RemoteDocumentSummary,
    type RemoteDraft,
    type RemoteErrorBody,
    type RemoteImageUploadResult,
    type RemoteManifest,
    type UpdateDraftOptions,
} from "./types.js";
