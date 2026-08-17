import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import { RemoteSession, draftLocalPath } from "../../../src/remote/session";

const BASE_URL = "https://ew.example.com/remote/v1/blog";

const MANIFEST = {
    protocol: "cmtx-remote",
    version: 1,
    capabilities: ["drafts", "changes"],
    endpoints: {
        documents: "/remote/v1/documents",
        drafts: "/remote/v1/drafts",
        changes: "/remote/v1/changes",
        images: "/remote/v1/images",
    },
    limits: { maxContentBytes: 1048576, maxImageBytes: 20971520 },
};

function contextMock(): vscode.ExtensionContext {
    const secrets = new Map<string, string>();
    const globalState = new Map<string, unknown>();
    return {
        secrets: {
            get: (key: string) => Promise.resolve(secrets.get(key)),
            store: (key: string, value: string) => Promise.resolve(secrets.set(key, value)),
            delete: (key: string) => Promise.resolve(secrets.delete(key)),
        },
        globalState: {
            get: (key: string) => globalState.get(key),
            update: (key: string, value: unknown) => Promise.resolve(globalState.set(key, value)),
        },
    } as unknown as vscode.ExtensionContext;
}

function json(body: unknown, status = 200, headers?: Record<string, string>): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json", ...headers },
    });
}

describe("remote/session", () => {
    let workspaceDir: string;
    let fetchMock: ReturnType<typeof vi.fn>;
    let ctx: vscode.ExtensionContext;

    beforeEach(async () => {
        workspaceDir = mkdtempSync(join(tmpdir(), "cmtx-remote-session-"));
        vi.clearAllMocks();
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.baseUrl" ? BASE_URL : def)),
        } as never);
        fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
        ctx = contextMock();
        const { scopeOf } = await import("@cmtx/remote");
        await ctx.secrets.store(`cmtx.remote.pat.${scopeOf(BASE_URL)}`, "ewpat_test");
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        rmSync(workspaceDir, { recursive: true, force: true });
    });

    async function connect(): Promise<RemoteSession> {
        fetchMock.mockResolvedValueOnce(json(MANIFEST));
        const session = await RemoteSession.connect(ctx, workspaceDir);
        expect(session).not.toBeNull();
        return session!;
    }

    it("connect：baseUrl/PAT 缺失返回 null", async () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => def),
        } as never);
        expect(await RemoteSession.connect(ctx, workspaceDir)).toBeNull();

        // 有 baseUrl 无 PAT
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.baseUrl" ? BASE_URL : def)),
        } as never);
        expect(await RemoteSession.connect(contextMock(), workspaceDir)).toBeNull();
    });

    it("materializeDraft：payload → 本地文件 + state/base 落盘", async () => {
        const session = await connect();
        const draft = {
            draftId: 42,
            revision: 1,
            etag: "r1-abc",
            payload: { title: "测试", body: "正文" },
        };
        const { path, written } = session.materializeDraft(draft);
        expect(written).toBe(true);
        const content = readFileSync(path, "utf-8");
        expect(content).toContain("title: 测试");
        expect(content).toContain("正文");

        const state = session.store.load();
        expect(state.drafts["42"].etag).toBe("r1-abc");
        expect(session.store.readBase("draft-42")).toBe(content);
    });

    it("materializeDraft：本地领先时不覆盖（written=false）", async () => {
        const session = await connect();
        const draft = { draftId: 42, revision: 1, etag: "r1-abc", payload: { title: "t", body: "远端" } };
        const { path } = session.materializeDraft(draft);
        // 本地改动
        writeFileSync(path, readFileSync(path, "utf-8") + "\n本地新增\n", "utf-8");

        const second = session.materializeDraft({ ...draft, payload: { title: "t", body: "远端新版" } });
        expect(second.written).toBe(false);
        expect(readFileSync(path, "utf-8")).toContain("本地新增");
    });

    it("pushDraft：markdown → payload 推送 + base/state 更新", async () => {
        const session = await connect();
        const draft = { draftId: 42, revision: 1, etag: "r1-abc", payload: { title: "t", body: "旧" } };
        session.materializeDraft(draft);

        fetchMock.mockResolvedValueOnce(
            json({ draftId: 42, revision: 2, etag: "r2-def", payload: { title: "t2", body: "新内容" } }),
        );
        const path = draftLocalPath(session.store, 42);
        const updated = await session.pushDraft(42, "---\ntitle: t2\n---\n新内容");
        expect(updated.revision).toBe(2);

        // If-Match 头携带 r1（乐观锁）
        const init = fetchMock.mock.calls.at(-1)?.[1] as RequestInit;
        expect((init.headers as Record<string, string>)["If-Match"]).toBe('"r1"');

        const state = session.store.load();
        expect(state.drafts["42"].revision).toBe(2);
        expect(session.store.readBase("draft-42")).toBe("---\ntitle: t2\n---\n新内容");
    });

    it("classifyDraft：远端已删 + 有追踪 → deleted-remote", async () => {
        const session = await connect();
        session.materializeDraft({ draftId: 9, revision: 1, etag: "r1-x", payload: { body: "x" } });
        expect(session.classifyDraft(null, 9)).toBe("deleted-remote");
    });

    it("classifyDraft：本地未改 + etag 一致 → synced", async () => {
        const session = await connect();
        const draft = { draftId: 9, revision: 1, etag: "r1-x", payload: { body: "x" } };
        session.materializeDraft(draft);
        expect(session.classifyDraft(draft, 9)).toBe("synced");
    });

    it("materializeDocument：写入 <workspace>/<slug>.md + base", async () => {
        const session = await connect();
        fetchMock.mockResolvedValueOnce(
            json(
                { slug: "2026-08/hello", revision: 5, etag: "r5-zz", content: "---\ntitle: hi\n---\n正文" },
                200,
                { etag: "r5-zz" },
            ),
        );
        const { path, written } = await session.materializeDocument("2026-08/hello");
        expect(written).toBe(true);
        expect(path.replaceAll("\\", "/")).toContain("2026-08/hello.md");
        expect(session.store.readBase("2026-08/hello")).toContain("正文");
        expect(session.store.load().documents["2026-08/hello"].revision).toBe(5);
    });

    it("untrackDraft：state + base 清理", async () => {
        const session = await connect();
        session.materializeDraft({ draftId: 5, revision: 1, etag: "r1-y", payload: { body: "y" } });
        session.untrackDraft(5);
        expect(session.store.load().drafts["5"]).toBeUndefined();
        expect(session.store.readBase("draft-5")).toBeNull();
    });

    it("onDidChangeState：pushDraft 后触发", async () => {
        const session = await connect();
        session.materializeDraft({ draftId: 42, revision: 1, etag: "r1-abc", payload: { body: "x" } });
        const fired = vi.fn();
        session.onDidChangeState(fired);
        fetchMock.mockResolvedValueOnce(json({ draftId: 42, revision: 2, etag: "r2-def", payload: { body: "x2" } }));
        await session.pushDraft(42, "x2");
        expect(fired).toHaveBeenCalled();
        expect(existsSync(join(session.store.dir, "state.json"))).toBe(true);
    });

    it("pull：410 cursor_expired → cursor 重置后全量重建", async () => {
        const session = await connect();
        // 预置过期 cursor
        const state = session.store.load();
        state.cursor = "99999";
        session.store.save(state);

        fetchMock
            .mockResolvedValueOnce(
                json({ error: { code: "cursor_expired", message: "expired" } }, 410),
            )
            .mockResolvedValueOnce(json({ entries: [], nextCursor: "0", hasMore: false }));

        const result = await session.pull();
        expect(result.applied).toEqual([]);
        expect(session.store.load().cursor).toBe("0");
    });
});

describe("remote/session：draftLocalPath", () => {
    it("draftId 特殊字符清洗", () => {
        const store = { dir: "/x/.cmtx/remote/s" } as never;
        expect(draftLocalPath(store, "12")).toContain("12.md");
        expect(draftLocalPath(store, "a/b")).toContain("a_b.md");
    });
});
