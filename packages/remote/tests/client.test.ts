import { describe, it, expect } from "vitest";
import { createRemoteClient, RemoteApiError, PROTOCOL_NAME } from "../src/index.js";

/** 内存协议服务端 mock（模拟 DEV-017 端点语义，供 fetch 注入） */
function createMockServer() {
    const documents = new Map<string, { slug: string; revision: number; etag: string; updatedAt: string; content: string }>([
        ["hello", { slug: "hello", revision: 3, etag: "r3-aaa111", updatedAt: "2026-08-01T00:00:00.000Z", content: "---\ntitle: Hello\n---\n# Hi" }],
    ]);
    const drafts = new Map<number, { draftId: number; revision: number; etag: string; payload: Record<string, unknown> }>();
    let draftSeq = 0;
    const changes: { resource: string; slug?: string; type: string; origin?: string; updatedAt: string }[] = [];

    function json(body: unknown, status = 200, headers?: Record<string, string>): Response {
        return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
    }

    const fetchImpl = async (input: string | URL, init?: RequestInit): Promise<Response> => {
        const url = typeof input === "string" ? input : input.toString();
        const method = init?.method ?? "GET";
        const headers = (init?.headers ?? {}) as Record<string, string>;

        // manifest 发现为公开端点（DEV-017 §3.1：服务端可决定公开读端点）
        if (url.endsWith("/.well-known/cmtx-remote")) {
            return json({
                protocol: PROTOCOL_NAME,
                version: 1,
                capabilities: ["revisions", "rename", "trash", "images", "changes"],
                endpoints: { documents: "/remote/v1/documents", drafts: "/remote/v1/drafts", changes: "/remote/v1/changes", images: "/remote/v1/images" },
                limits: { maxContentBytes: 1048576, maxPayloadBytes: 2097152, maxImageBytes: 20971520 },
                server: { name: "mock", version: "1.0.0" },
            });
        }
        if ((headers.Authorization ?? "") !== "Bearer pat-test") return json({ error: { code: "unauthorized", message: "no token" } }, 401);
        if (url.includes("/remote/v1/documents/hello")) {
            const doc = documents.get("hello")!;
            return json(doc, 200, { etag: doc.etag });
        }
        if (url.includes("/remote/v1/documents")) {
            return json({ data: Array.from(documents.values()).map(({ content, ...rest }) => rest), total: documents.size, page: 1, size: 20 });
        }
        if (url.includes("/remote/v1/changes")) {
            return json({ entries: changes.map((c) => ({ ...c, etag: "r1-fff" })), nextCursor: "5", hasMore: false });
        }
        if (url.includes("/remote/v1/images")) {
            return json({ hash: "abc123", url: "https://cdn.example.com/abc123.webp", deduplicated: false }, 201);
        }

        // drafts 族
        if (url.includes("/promote")) {
            const id = Number(url.split("/drafts/")[1].split("/")[0]);
            const d = drafts.get(id);
            if (!d) return json({ error: { code: "not_found", message: "draft missing" } }, 404);
            drafts.delete(id);
            return json({ slug: "promoted-article", revision: 7 });
        }
        const draftMatch = /\/remote\/v1\/drafts(?:\/([^/?]+))?(?:\?.*)?$/.exec(url.replace(/^https?:\/\/[^/]+/, ""));
        if (draftMatch && url.includes("/remote/v1/drafts")) {
            const id = draftMatch[1];
            if (method === "POST" && !id) {
                const body = JSON.parse(String(init?.body));
                const draftId = ++draftSeq;
                const entry = { draftId, revision: 1, etag: "r1-new", payload: body.payload };
                drafts.set(draftId, entry);
                changes.push({ resource: "draft", type: "upserted", origin: body.origin, updatedAt: "2026-08-02T00:00:00.000Z" });
                return json(entry, 201);
            }
            const numId = Number(id);
            const existing = drafts.get(numId);
            if (!existing) return json({ error: { code: "not_found", message: "draft missing" } }, 404);
            if (method === "GET") return json(existing);
            if (method === "DELETE") {
                drafts.delete(numId);
                return json({ draftId: numId, deleted: true });
            }
            if (method === "PUT") {
                const body = JSON.parse(String(init?.body));
                // DEV-017：乐观锁走 If-Match 头（解析 "r<N>" revision 部分）
                const m = /^"?r(\d+)/.exec(headers["If-Match"] ?? "");
                if (!m || Number(m[1]) !== existing.revision) {
                    return json({ error: { code: "conflict", message: "revision mismatch", details: { currentRevision: existing.revision } } }, 409);
                }
                existing.revision += 1;
                existing.etag = `r${existing.revision}-upd`;
                existing.payload = body.payload;
                return json(existing);
            }
        }
        return json({ error: { code: "not_found", message: "no route" } }, 404);
    };

    return { fetchImpl, drafts, changes, documents };
}

function client(server: ReturnType<typeof createMockServer>) {
    return createRemoteClient({ baseUrl: "https://srv.example.com/remote/blog", token: "pat-test", origin: "test-origin", fetch: server.fetchImpl });
}

describe("createRemoteClient（协议客户端）", () => {
    it("init：manifest 发现与校验", async () => {
        const server = createMockServer();
        const c = client(server);
        const m = await c.init();
        expect(m.protocol).toBe("cmtx-remote");
        expect(m.capabilities).toContain("changes");
        expect(c.manifest?.limits.maxPayloadBytes).toBe(2097152);
    });

    it("init：版本不符拒绝", async () => {
        const server = createMockServer();
        const c = createRemoteClient({
            baseUrl: "https://srv.example.com",
            token: "pat-test",
            fetch: async (input, init) => {
                const res = await server.fetchImpl(input, init);
                if (String(input).includes("well-known")) {
                    const body = (await res.json()) as Record<string, unknown>;
                    return new Response(JSON.stringify({ ...body, version: 2 }), { status: 200 });
                }
                return res;
            },
        });
        await expect(c.init()).rejects.toThrowError(/Unsupported protocol/);
    });

    it("未 init 访问端点抛 internal 错误", async () => {
        const server = createMockServer();
        const c = client(server);
        await expect(c.listDocuments()).rejects.toThrowError(/init/);
    });

    it("documents：列表（不含 content）与单篇（含 content + header ETag）", async () => {
        const server = createMockServer();
        const c = client(server);
        await c.init();
        const list = await c.listDocuments();
        expect(list.data[0]).not.toHaveProperty("content");
        const doc = await c.getDocument("hello");
        expect(doc.content).toContain("# Hi");
        expect(doc.etag).toBe("r3-aaa111");
    });

    it("drafts：创建 201 → 更新 revision+1 → 乐观锁冲突 409 携带 currentRevision", async () => {
        const server = createMockServer();
        const c = client(server);
        await c.init();
        const created = await c.createDraft({ payload: { title: "草稿", body: "v1" } });
        expect(created.revision).toBe(1);

        const updated = await c.updateDraft(created.draftId, { payload: { title: "草稿", body: "v2" }, expectedRevision: 1 });
        expect(updated.revision).toBe(2);

        await expect(c.updateDraft(created.draftId, { payload: { body: "late" }, expectedRevision: 1 })).rejects.toSatisfy((err: unknown) => {
            const e = err as RemoteApiError;
            return e.status === 409 && e.code === "conflict" && e.details?.currentRevision === 2;
        });
    });

    it("drafts：删除后 GET 404；promote 返回 slug + revision 且服务端清理草稿", async () => {
        const server = createMockServer();
        const c = client(server);
        await c.init();
        const created = await c.createDraft({ payload: { body: "to promote" } });
        const promoted = await c.promoteDraft(created.draftId);
        expect(promoted).toMatchObject({ slug: "promoted-article", revision: 7 });
        expect(server.drafts.has(Number(created.draftId))).toBe(false);
        await expect(c.getDraft(created.draftId)).rejects.toSatisfy((e: unknown) => (e as RemoteApiError).status === 404);
    });

    it("changes：条目透传 + 401 无 token 抛 RemoteApiError", async () => {
        const server = createMockServer();
        server.changes.push({ resource: "document", slug: "hello", type: "upserted", origin: "other", updatedAt: "2026-08-03T00:00:00.000Z" });
        const c = client(server);
        await c.init();
        const feed = await c.getChanges(null);
        expect(feed.entries.length).toBe(1);
        expect(feed.nextCursor).toBe("5");

        const noAuth = createRemoteClient({ baseUrl: "https://srv.example.com/remote/blog", token: "bad", fetch: server.fetchImpl });
        await noAuth.init();
        await expect(noAuth.getChanges(null)).rejects.toSatisfy((e: unknown) => (e as RemoteApiError).code === "unauthorized");
    });

    it("images： multipart 上传返回可插入 URL", async () => {
        const server = createMockServer();
        const c = client(server);
        await c.init();
        const res = await c.uploadImage(new Uint8Array([1, 2, 3]), "a.png");
        expect(res.url).toBe("https://cdn.example.com/abc123.webp");
        expect(res.deduplicated).toBe(false);
    });
});
