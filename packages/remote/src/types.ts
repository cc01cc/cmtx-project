/**
 * cmtx-remote 协议类型定义（协议规范：DEV-017-cmtx-remote-protocol.md）。
 * 协议名 `cmtx-remote`，版本 1：Markdown 文档工作区在客户端与内容服务端之间的同步契约。
 * 资源分层：drafts 写入工作区（draftId/revision 乐观锁）+ documents 只读发布层 + promote 发布动作。
 */

/** 协议常量 */
export const PROTOCOL_NAME = "cmtx-remote";
export const PROTOCOL_VERSION = 1;
/** 发现路径固定为 {base}/.well-known/cmtx-remote（DEV-017 §3.1） */
export const WELL_KNOWN_PATH = "/.well-known/cmtx-remote";

/** 客户端与服务端均可实现的 capability 全集 */
export type Capability = "revisions" | "rename" | "trash" | "images" | "changes" | "events-sse";

/** 服务端能力清单（manifest endpoints 为相对 base URL 路径，服务端可自定义挂载点） */
export interface RemoteManifest {
    protocol: string;
    version: number;
    capabilities: string[];
    endpoints: {
        documents: string;
        drafts: string;
        changes: string;
        images: string;
        events?: string;
    };
    limits: {
        maxContentBytes: number;
        /** 草稿 payload 上限（服务端可选声明；缺省按协议默认 2 MiB） */
        maxPayloadBytes?: number;
        maxImageBytes: number;
    };
    server?: { name?: string; version?: string };
}

/** documents 层文档（读取路径 raw text 含 frontmatter；metadata 为只读投影） */
export interface RemoteDocument {
    slug: string;
    revision: number;
    etag: string;
    updatedAt: string;
    content?: string;
    contentType?: string;
    metadata?: Record<string, unknown>;
}

/** documents 列表项（不含 content） */
export interface RemoteDocumentSummary {
    slug: string;
    revision: number;
    etag: string;
    updatedAt: string;
    metadata?: Record<string, unknown>;
}

/** drafts 草稿（写入工作区；payload 为结构化字段，body 为完整正文不含 frontmatter） */
export interface RemoteDraft {
    draftId: string | number;
    site?: string;
    ownerAccountId?: number;
    targetPostSlug?: string | null;
    payload?: Record<string, unknown>;
    revision: number;
    etag?: string;
    basePostUpdatedAt?: string | null;
    updatedAt?: string;
}

/** 草稿创建参数（targetPostSlug 缺省 = 新建草稿；DEV-017 §5.2） */
export interface CreateDraftOptions {
    site?: string;
    targetPostSlug?: string;
    payload: Record<string, unknown>;
}

/** 草稿更新参数（expectedRevision → 客户端构造 If-Match 头；已知 etag 可直接传） */
export interface UpdateDraftOptions {
    payload: Record<string, unknown>;
    expectedRevision: number;
    /** 草稿当前 etag（优先作为 If-Match 直发；缺省由 expectedRevision 构造 "r<N>"） */
    etag?: string;
}

/** 草稿列表查询（cursor 分页，DEV-017 §5.2） */
export interface ListDraftsOptions {
    site?: string;
    owner?: string | number;
    cursor?: string;
    limit?: number;
}

/** drafts 列表响应（cursor 分页） */
export interface DraftsListResult {
    data: Partial<RemoteDraft>[];
    nextCursor: string;
    hasMore: boolean;
}

/** promote 发布参数（新建草稿需 slug；编辑草稿携带建草稿时文章 ETag） */
export interface PromoteDraftOptions {
    slug?: string;
    ifMatch?: string;
}

/** changes feed 变更条目（单 feed 覆盖双资源） */
export interface RemoteChangeEntry {
    resource: "document" | "draft";
    slug?: string;
    draftId?: string | number;
    type: "upserted" | "deleted" | "promoted";
    revision?: number;
    etag?: string;
    updatedAt: string;
    /** 产生方 clientId（客户端忽略自己产生的变更，防推送回显） */
    origin?: string;
}

/** changes feed 响应 */
export interface ChangesFeedResult {
    entries: RemoteChangeEntry[];
    nextCursor: string;
    hasMore: boolean;
}

/** images 上传结果 */
export interface RemoteImageUploadResult {
    hash: string;
    url: string;
    mime?: string;
    width?: number;
    height?: number;
    size?: number;
    deduplicated?: boolean;
    previewUrl?: string;
}

/** 分页列表响应 */
export interface PagedList<T> {
    data: T[];
    total: number;
    page: number;
    size: number;
}

/** 协议错误体（DEV-017 §6） */
export interface RemoteErrorBody {
    error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
    };
}

/** 协议 API 错误（保留服务端 code/status/details，供冲突分支判断） */
export class RemoteApiError extends Error {
    readonly code: string;
    readonly status: number;
    readonly details?: Record<string, unknown>;

    constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
        super(message);
        this.name = "RemoteApiError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

/** 客户端配置（token 支持延迟求值；fetch 可注入便于测试与自定义传输） */
export interface RemoteClientConfig {
    /** 服务端 base URL（如 https://ew.example.com/remote/blog） */
    baseUrl: string;
    /** Bearer token 或其提供者 */
    token: string | (() => string | Promise<string>);
    /** 客户端稳定 id（写入变更事件 origin，用于自滤），缺省自动生成 */
    origin?: string;
    /** 可注入的 fetch 实现（缺省 globalThis.fetch） */
    fetch?: (input: string | URL, init?: RequestInit) => Promise<Response>;
}
