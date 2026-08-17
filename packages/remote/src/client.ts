import { createHash } from "node:crypto";
import {
    PROTOCOL_NAME,
    PROTOCOL_VERSION,
    RemoteApiError,
    WELL_KNOWN_PATH,
    type ChangesFeedResult,
    type CreateDraftOptions,
    type DraftsListResult,
    type ListDraftsOptions,
    type PagedList,
    type PromoteDraftOptions,
    type RemoteClientConfig,
    type RemoteDocument,
    type RemoteDocumentSummary,
    type RemoteDraft,
    type RemoteImageUploadResult,
    type RemoteManifest,
    type UpdateDraftOptions,
} from "./types.js";

/** 协议客户端入口（DEV-013：工厂函数模式；函数 API 为主导出） */
export interface RemoteClient {
    /** 已加载的 manifest（init 前为 null） */
    readonly manifest: RemoteManifest | null;
    /** 客户端 origin id */
    readonly origin: string;
    /** 发现并校验 manifest（protocol/version 不符抛 RemoteApiError） */
    init(): Promise<RemoteManifest>;
    /** documents 列表（只读；不含 content；cursor 分页见服务端） */
    listDocuments(options?: { cursor?: string; limit?: number; status?: string }): Promise<PagedList<RemoteDocumentSummary> & { nextCursor?: string }>;
    /** documents 单篇（含 content；响应携带 ETag） */
    getDocument(slug: string): Promise<RemoteDocument>;
    /** 创建草稿（postSlug 缺省 = 新建） */
    createDraft(options: CreateDraftOptions): Promise<RemoteDraft>;
    /** 草稿列表（cursor 分页；Admin 视角服务端全量；member 服务端强制本人） */
    listDrafts(options?: ListDraftsOptions): Promise<DraftsListResult>;
    /** 单篇草稿 */
    getDraft(draftId: string | number): Promise<RemoteDraft>;
    /** 更新草稿（乐观锁：expectedRevision 不符 → RemoteApiError code=conflict） */
    updateDraft(draftId: string | number, options: UpdateDraftOptions): Promise<RemoteDraft>;
    /** 作废草稿（工作态数据，不进回收站） */
    deleteDraft(draftId: string | number): Promise<void>;
    /** 晋升发布（服务端清理草稿；编辑草稿建议携带建草稿时文章 ETag） */
    promoteDraft(draftId: string | number, options?: PromoteDraftOptions): Promise<{ slug: string; revision: number }>;
    /** changes feed（全局单调 cursor；410 cursor_expired → RemoteApiError code=cursor_expired，调用方全量重建） */
    getChanges(cursor: string | null, limit?: number): Promise<ChangesFeedResult>;
    /** 图片上传（一步返回可插入 Markdown 的公开 URL） */
    uploadImage(file: Blob | Uint8Array, filename: string): Promise<RemoteImageUploadResult>;
}

/** base URL 拼接（容忍尾斜杠与端点前导斜杠差异） */
function joinUrl(base: string, path: string): string {
    const b = base.endsWith("/") ? base.slice(0, -1) : base;
    const p = path.startsWith("/") ? path : `/${path}`;
    return `${b}${p}`;
}

/** URL-safe base64 短串（origin 缺省生成；不依赖外部包） */
function randomToken(length = 8): string {
    return createHash("sha256").update(`${Date.now()}-${Math.random()}`).digest("base64url").slice(0, length);
}

async function resolveToken(config: RemoteClientConfig): Promise<string> {
    return typeof config.token === "function" ? await config.token() : config.token;
}

/**
 * 创建 cmtx-remote 协议客户端。
 * @example
 * const client = createRemoteClient({ baseUrl: "https://ew.example.com/remote/blog", token: "pat-..." });
 * await client.init();
 * const doc = await client.getDocument("my-article");
 */
export function createRemoteClient(config: RemoteClientConfig): RemoteClient {
    const fetchImpl = config.fetch ?? ((input: string | URL, init?: RequestInit) => globalThis.fetch(input, init));
    const origin = config.origin ?? `cmtx-${randomToken()}`;
    let manifest: RemoteManifest | null = null;

    function endpoint(name: "documents" | "drafts" | "changes" | "images"): string {
        if (!manifest) throw new RemoteApiError(500, "internal", "Client not initialized: call init() first");
        return joinUrl(config.baseUrl, manifest.endpoints[name]);
    }

    async function request<T>(url: string, init?: RequestInit): Promise<T> {
        const token = await resolveToken(config);
        const headers: Record<string, string> = {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            ...(init?.headers as Record<string, string> | undefined),
        };
        const res = await fetchImpl(url, { ...init, headers });
        if (!res.ok) {
            const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null;
            const code = body?.error?.code ?? "internal";
            const message = body?.error?.message ?? `HTTP ${res.status}`;
            throw new RemoteApiError(res.status, code, message, body?.error?.details);
        }
        return (await res.json()) as T;
    }

    return {
        get manifest(): RemoteManifest | null {
            return manifest;
        },
        get origin(): string {
            return origin;
        },

        async init(): Promise<RemoteManifest> {
            const token = await resolveToken(config);
            const res = await fetchImpl(joinUrl(config.baseUrl, WELL_KNOWN_PATH), {
                headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new RemoteApiError(res.status, "internal", `Manifest discovery failed: HTTP ${res.status}`);
            const m = (await res.json()) as RemoteManifest;
            if (m.protocol !== PROTOCOL_NAME || m.version !== PROTOCOL_VERSION) {
                throw new RemoteApiError(500, "internal", `Unsupported protocol: ${m.protocol}@${m.version} (expected ${PROTOCOL_NAME}@${PROTOCOL_VERSION})`);
            }
            manifest = m;
            return m;
        },

        async listDocuments(options?: { cursor?: string; limit?: number; status?: string }) {
            const q = new URLSearchParams();
            if (options?.cursor) q.set("cursor", options.cursor);
            if (options?.limit !== undefined) q.set("limit", String(options.limit));
            if (options?.status) q.set("status", options.status);
            const qs = q.toString();
            return request(endpoint("documents") + (qs ? `?${qs}` : ""));
        },

        async getDocument(slug: string): Promise<RemoteDocument> {
            const token = await resolveToken(config);
            const res = await fetchImpl(`${endpoint("documents")}/${encodeURIComponent(slug)}`, {
                headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
                throw new RemoteApiError(res.status, body?.error?.code ?? "internal", body?.error?.message ?? `HTTP ${res.status}`);
            }
            const doc = (await res.json()) as RemoteDocument;
            // ETag 以 header 为准（协议允许双给），缺失时保留 body etag
            const headerEtag = res.headers.get("etag");
            if (headerEtag && !doc.etag) doc.etag = headerEtag;
            return doc;
        },

        createDraft(options: CreateDraftOptions): Promise<RemoteDraft> {
            return request<RemoteDraft>(endpoint("drafts"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ site: options.site, targetPostSlug: options.targetPostSlug, payload: options.payload, origin }),
            });
        },

        async listDrafts(options?: ListDraftsOptions): Promise<DraftsListResult> {
            const q = new URLSearchParams();
            if (options?.site) q.set("site", options.site);
            if (options?.owner !== undefined) q.set("owner", String(options.owner));
            if (options?.cursor) q.set("cursor", options.cursor);
            if (options?.limit !== undefined) q.set("limit", String(options.limit));
            const qs = q.toString();
            return request(endpoint("drafts") + (qs ? `?${qs}` : ""));
        },

        getDraft(draftId: string | number): Promise<RemoteDraft> {
            return request<RemoteDraft>(`${endpoint("drafts")}/${encodeURIComponent(String(draftId))}`);
        },

        updateDraft(draftId: string | number, options: UpdateDraftOptions): Promise<RemoteDraft> {
            // DEV-017 §5.2：乐观锁走 If-Match 头（etag 优先，否则由 revision 构造 "r<N>"——服务端解析 revision 部分）
            const ifMatch = options.etag ?? `"r${options.expectedRevision}"`;
            return request<RemoteDraft>(`${endpoint("drafts")}/${encodeURIComponent(String(draftId))}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", "If-Match": ifMatch },
                body: JSON.stringify({ payload: options.payload, origin }),
            });
        },

        async deleteDraft(draftId: string | number): Promise<void> {
            const token = await resolveToken(config);
            const res = await fetchImpl(`${endpoint("drafts")}/${encodeURIComponent(String(draftId))}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
                throw new RemoteApiError(res.status, body?.error?.code ?? "internal", body?.error?.message ?? `HTTP ${res.status}`);
            }
        },

        promoteDraft(draftId: string | number, options?: PromoteDraftOptions): Promise<{ slug: string; revision: number }> {
            const headers: Record<string, string> = { "Content-Type": "application/json" };
            if (options?.ifMatch) headers["If-Match"] = options.ifMatch;
            return request(`${endpoint("drafts")}/${encodeURIComponent(String(draftId))}/promote`, {
                method: "POST",
                headers,
                body: JSON.stringify({ slug: options?.slug, origin }),
            });
        },

        async getChanges(cursor: string | null, limit?: number): Promise<ChangesFeedResult> {
            const q = new URLSearchParams();
            if (cursor) q.set("cursor", cursor);
            if (limit !== undefined) q.set("limit", String(limit));
            const qs = q.toString();
            return request(endpoint("changes") + (qs ? `?${qs}` : ""));
        },

        async uploadImage(file: Blob | Uint8Array, filename: string): Promise<RemoteImageUploadResult> {
            const token = await resolveToken(config);
            const form = new FormData();
            // Uint8Array<ArrayBufferLike> 与 BlobPart 的 TS 6 严格性桥接（运行时等价）
            const blob = file instanceof Uint8Array ? new Blob([file as unknown as BlobPart]) : file;
            form.append("file", blob, filename);
            const res = await fetchImpl(endpoint("images"), {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: form,
            });
            if (!res.ok) {
                const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
                throw new RemoteApiError(res.status, body?.error?.code ?? "internal", body?.error?.message ?? `HTTP ${res.status}`);
            }
            return (await res.json()) as RemoteImageUploadResult;
        },
    };
}
