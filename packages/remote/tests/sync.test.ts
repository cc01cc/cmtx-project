import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyState, createRemoteClient, createSyncEngine, createSyncStateStore, PROTOCOL_NAME } from "../src/index.js";

describe("classifyState（五态分类，纯函数）", () => {
    it("双无 → synced", () => {
        expect(classifyState({ localContent: null, syncedEtag: null, baseContent: null, remoteEtag: null })).toBe("synced");
    });
    it("有追踪无远端 → deleted-remote", () => {
        expect(classifyState({ localContent: "x", syncedEtag: "r1", baseContent: "x", remoteEtag: null })).toBe("deleted-remote");
    });
    it("有远端无本地 → remote-ahead", () => {
        expect(classifyState({ localContent: null, syncedEtag: null, baseContent: null, remoteEtag: "r1" })).toBe("remote-ahead");
    });
    it("etag 一致且本地无改动 → synced", () => {
        expect(classifyState({ localContent: "same", syncedEtag: "r1", baseContent: "same", remoteEtag: "r1" })).toBe("synced");
    });
    it("etag 一致但本地有改动 → local-ahead", () => {
        expect(classifyState({ localContent: "changed", syncedEtag: "r1", baseContent: "same", remoteEtag: "r1" })).toBe("local-ahead");
    });
    it("etag 不一致、本地无改动 → remote-ahead", () => {
        expect(classifyState({ localContent: "same", syncedEtag: "r1", baseContent: "same", remoteEtag: "r2" })).toBe("remote-ahead");
    });
    it("etag 不一致且本地有改动 → conflict", () => {
        expect(classifyState({ localContent: "mine", syncedEtag: "r1", baseContent: "same", remoteEtag: "r2" })).toBe("conflict");
    });
});

/** mock 协议服务端（documents 可控 + changes 队列） */
function createMockServer() {
    const documents = new Map<string, { slug: string; revision: number; etag: string; content: string; updatedAt: string }>();
    const changes: Array<{ resource: string; slug?: string; draftId?: number; type: string; revision?: number; etag?: string; origin?: string; updatedAt: string }> = [];
    const drafts = new Map<number, { draftId: number; revision: number; payload: Record<string, unknown> }>();
    let draftSeq = 0;

    const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
        new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

    const fetchImpl = async (input: string | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input);
        if (url.endsWith("/.well-known/cmtx-remote")) {
            return json({
                protocol: PROTOCOL_NAME,
                version: 1,
                capabilities: ["changes"],
                endpoints: { documents: "/remote/v1/documents", drafts: "/remote/v1/drafts", changes: "/remote/v1/changes", images: "/remote/v1/images" },
                limits: { maxContentBytes: 1048576, maxImageBytes: 20971520 },
            });
        }
        const docMatch = /\/remote\/v1\/documents\/([^/?]+)/.exec(url);
        if (docMatch) {
            const doc = documents.get(decodeURIComponent(docMatch[1]));
            if (!doc) return json({ error: { code: "not_found", message: "missing" } }, 404);
            return json(doc, 200, { etag: doc.etag });
        }
        if (url.includes("/remote/v1/documents")) {
            return json({ data: [...documents.values()].map(({ content, ...rest }) => rest), total: documents.size, page: 1, size: 20 });
        }
        if (url.includes("/remote/v1/changes")) {
            return json({ entries: changes, nextCursor: String(changes.length), hasMore: false });
        }
        if (url.includes("/remote/v1/drafts")) {
            const method = init?.method ?? "GET";
            if (method === "POST") {
                const body = JSON.parse(String(init?.body));
                const draftId = ++draftSeq;
                const entry = { draftId, revision: 1, payload: body.payload };
                drafts.set(draftId, entry);
                return json(entry, 201);
            }
            const m = /\/drafts\/(\d+)/.exec(url);
            if (m && method === "PUT") {
                const id = Number(m[1]);
                const existing = drafts.get(id)!;
                const body = JSON.parse(String(init?.body));
                // DEV-017：乐观锁走 If-Match 头（解析 "r<N>" revision 部分）
                const im = /^"?r(\d+)/.exec(((init?.headers ?? {}) as Record<string, string>)["If-Match"] ?? "");
                if (!im || Number(im[1]) !== existing.revision) {
                    return json({ error: { code: "conflict", message: "mismatch", details: { currentRevision: existing.revision } } }, 409);
                }
                existing.revision += 1;
                existing.payload = body.payload;
                return json(existing);
            }
        }
        return json({ error: { code: "not_found", message: "no route" } }, 404);
    };

    return { fetchImpl, documents, changes, drafts };
}

describe("SyncEngine（双资源同步引擎）", () => {
    let workspace: string;

    beforeEach(() => {
        workspace = mkdtempSync(join(tmpdir(), "cmtx-remote-ws-"));
    });
    afterEach(() => {
        rmSync(workspace, { recursive: true, force: true });
    });

    async function setup(origin = "test-origin") {
        const server = createMockServer();
        const client = createRemoteClient({ baseUrl: "https://srv.example.com/remote/blog", token: "pat-test", origin, fetch: server.fetchImpl });
        await client.init();
        const store = createSyncStateStore({ workspaceDir: workspace, baseUrl: "https://srv.example.com/remote/blog" });
        const engine = createSyncEngine({ client, store, workspaceDir: workspace });
        return { server, client, store, engine };
    }

    it("pull：新远端文档写入本地 + 状态与 base 落盘", async () => {
        const { server, engine, store } = await setup();
        server.documents.set("new-doc", { slug: "new-doc", revision: 1, etag: "r1-abc", content: "# New", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "new-doc", type: "upserted", revision: 1, etag: "r1-abc", updatedAt: "2026-08-10T00:00:00.000Z" });

        const result = await engine.pull();
        expect(result.applied).toContain("new-doc");
        expect(readFileSync(join(workspace, "new-doc.md"), "utf-8")).toBe("# New");
        const state = store.load();
        expect(state.documents["new-doc"].etag).toBe("r1-abc");
        expect(store.readBase("new-doc")).toBe("# New");
        expect(state.cursor).toBe("1");
    });

    it("pull：origin 自滤（自己产生的变更不触发拉取）", async () => {
        const { server, engine } = await setup("self-id");
        server.documents.set("own", { slug: "own", revision: 1, etag: "r1-own", content: "# Own", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "own", type: "upserted", etag: "r1-own", origin: "self-id", updatedAt: "2026-08-10T00:00:00.000Z" });

        const result = await engine.pull();
        expect(result.applied).not.toContain("own");
        expect(existsSync(join(workspace, "own.md"))).toBe(false);
    });

    it("pull：deleted-remote 移入 .cmtx/trash 不静默删除", async () => {
        const { server, engine, store } = await setup();
        // 先建立同步状态
        server.documents.set("victim", { slug: "victim", revision: 1, etag: "r1-v", content: "# Victim", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "victim", type: "upserted", etag: "r1-v", updatedAt: "2026-08-10T00:00:00.000Z" });
        await engine.pull();
        expect(existsSync(join(workspace, "victim.md"))).toBe(true);

        // 远端删除
        server.documents.delete("victim");
        server.changes.length = 0;
        server.changes.push({ resource: "document", slug: "victim", type: "deleted", updatedAt: "2026-08-11T00:00:00.000Z" });
        const result = await engine.pull();
        expect(result.deletedRemote).toContain("victim");
        expect(existsSync(join(workspace, "victim.md"))).toBe(false);
        const trash = readdirSync(join(workspace, ".cmtx", "trash"));
        expect(trash.some((f) => f.includes("victim.md"))).toBe(true);
        expect(store.load().documents["victim"]).toBeUndefined();
    });

    it("pull：本地有改动 + 远端变更 → conflict 记录（不覆盖本地）", async () => {
        const { server, engine } = await setup();
        server.documents.set("battle", { slug: "battle", revision: 1, etag: "r1-b", content: "base-line", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", etag: "r1-b", updatedAt: "2026-08-10T00:00:00.000Z" });
        await engine.pull();

        // 本地修改 + 远端也修改
        writeFileSync(join(workspace, "battle.md"), "local-edit", "utf-8");
        server.documents.set("battle", { slug: "battle", revision: 2, etag: "r2-b", content: "remote-edit", updatedAt: "2026-08-11T00:00:00.000Z" });
        server.changes.length = 0;
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", revision: 2, etag: "r2-b", updatedAt: "2026-08-11T00:00:00.000Z" });

        const result = await engine.pull();
        expect(result.conflicts.length).toBe(1);
        expect(result.conflicts[0]).toMatchObject({ key: "battle", base: "base-line", local: "local-edit", remote: "remote-edit" });
        expect(readFileSync(join(workspace, "battle.md"), "utf-8")).toBe("local-edit"); // 本地未被动覆盖
    });

    it("resolveConflict：remote 选择用远端覆盖并收敛状态", async () => {
        const { server, engine, store } = await setup();
        server.documents.set("battle", { slug: "battle", revision: 1, etag: "r1-b", content: "base-line", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", etag: "r1-b", updatedAt: "2026-08-10T00:00:00.000Z" });
        await engine.pull();
        writeFileSync(join(workspace, "battle.md"), "local-edit", "utf-8");
        server.documents.set("battle", { slug: "battle", revision: 2, etag: "r2-b", content: "remote-edit", updatedAt: "2026-08-11T00:00:00.000Z" });
        server.changes.length = 0;
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", revision: 2, etag: "r2-b", updatedAt: "2026-08-11T00:00:00.000Z" });
        const { conflicts } = await engine.pull();

        await engine.resolveConflict(conflicts[0], "remote");
        expect(readFileSync(join(workspace, "battle.md"), "utf-8")).toBe("remote-edit");
        expect(store.load().documents["battle"].etag).toBe("r2-b");
    });

    it("resolveConflict：local 选择经 drafts 重建草稿（本地内容不丢）", async () => {
        const { server, engine } = await setup();
        server.documents.set("battle", { slug: "battle", revision: 1, etag: "r1-b", content: "base-line", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", etag: "r1-b", updatedAt: "2026-08-10T00:00:00.000Z" });
        await engine.pull();
        writeFileSync(join(workspace, "battle.md"), "local-edit", "utf-8");
        server.documents.set("battle", { slug: "battle", revision: 2, etag: "r2-b", content: "remote-edit", updatedAt: "2026-08-11T00:00:00.000Z" });
        server.changes.length = 0;
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", revision: 2, etag: "r2-b", updatedAt: "2026-08-11T00:00:00.000Z" });
        const { conflicts } = await engine.pull();

        const res = await engine.resolveConflict(conflicts[0], "local");
        expect(res.draft?.payload).toMatchObject({ body: "local-edit" });
        expect(server.drafts.size).toBe(1);
    });

    it("resolveConflict：copy 选择保存冲突副本", async () => {
        const { server, engine } = await setup();
        server.documents.set("battle", { slug: "battle", revision: 1, etag: "r1-b", content: "base-line", updatedAt: "2026-08-10T00:00:00.000Z" });
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", etag: "r1-b", updatedAt: "2026-08-10T00:00:00.000Z" });
        await engine.pull();
        writeFileSync(join(workspace, "battle.md"), "local-edit", "utf-8");
        server.documents.set("battle", { slug: "battle", revision: 2, etag: "r2-b", content: "remote-edit", updatedAt: "2026-08-11T00:00:00.000Z" });
        server.changes.length = 0;
        server.changes.push({ resource: "document", slug: "battle", type: "upserted", revision: 2, etag: "r2-b", updatedAt: "2026-08-11T00:00:00.000Z" });
        const { conflicts } = await engine.pull();

        await engine.resolveConflict(conflicts[0], "copy");
        const copies = readdirSync(workspace).filter((f) => f.includes(".conflict-"));
        expect(copies.length).toBe(1);
        expect(readFileSync(join(workspace, copies[0]), "utf-8")).toBe("local-edit");
        expect(readFileSync(join(workspace, "battle.md"), "utf-8")).toBe("remote-edit");
    });

    it("pushDraftPayload：创建 → 更新（乐观锁）→ 状态记录 revision", async () => {
        const { engine, store } = await setup();
        const created = await engine.pushDraftPayload({ body: "draft-v1" }, null, null);
        expect(created.revision).toBe(1);

        const updated = await engine.pushDraftPayload({ body: "draft-v2" }, created.draftId, 1);
        expect(updated.revision).toBe(2);
        const state = store.load();
        expect(state.drafts[String(created.draftId)].revision).toBe(2);
    });

    it("pushDraftPayload：乐观锁冲突抛 RemoteApiError code=conflict", async () => {
        const { engine } = await setup();
        const created = await engine.pushDraftPayload({ body: "v1" }, null, null);
        await expect(engine.pushDraftPayload({ body: "late" }, created.draftId, 999)).rejects.toSatisfy((e: unknown) => (e as { code?: string }).code === "conflict");
    });
});
