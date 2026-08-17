import { beforeEach, describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import {
    configureRemote,
    disconnectRemote,
    fingerprintOf,
    getRemoteAdminUrl,
    getRemoteBaseUrl,
    getRemoteOrigin,
    getRemoteToken,
    isValidBaseUrl,
    patKeyOf,
} from "../../../src/remote/config";

/** 内存 SecretStorage / globalState mock */
function createContextMock() {
    const secrets = new Map<string, string>();
    const globalState = new Map<string, unknown>();
    return {
        secrets: {
            get: vi.fn((key: string) => Promise.resolve(secrets.get(key))),
            store: vi.fn((key: string, value: string) => {
                secrets.set(key, value);
                return Promise.resolve();
            }),
            delete: vi.fn((key: string) => {
                secrets.delete(key);
                return Promise.resolve();
            }),
            secretsMap: secrets,
        },
        globalState: {
            get: vi.fn((key: string) => globalState.get(key)),
            update: vi.fn((key: string, value: unknown) => {
                globalState.set(key, value);
                return Promise.resolve();
            }),
            stateMap: globalState,
        },
    } as unknown as vscode.ExtensionContext & {
        secrets: { secretsMap: Map<string, string> };
        globalState: { stateMap: Map<string, unknown> };
    };
}

const VALID_MANIFEST = {
    protocol: "cmtx-remote",
    version: 1,
    capabilities: ["drafts", "changes"],
    endpoints: { documents: "/remote/v1/documents", drafts: "/remote/v1/drafts", changes: "/remote/v1/changes", images: "/remote/v1/images" },
    limits: { maxContentBytes: 1048576, maxImageBytes: 20971520 },
};

describe("remote/config：纯函数", () => {
    it("isValidBaseUrl：仅接受 http/https", () => {
        expect(isValidBaseUrl("https://ew.example.com/remote/v1/blog")).toBe(true);
        expect(isValidBaseUrl("http://localhost:12720/remote/v1/blog")).toBe(true);
        expect(isValidBaseUrl("ftp://x.com")).toBe(false);
        expect(isValidBaseUrl("not-a-url")).toBe(false);
        expect(isValidBaseUrl("")).toBe(false);
    });

    it("patKeyOf：按 baseUrl scope 隔离（不同空间不同 key）", () => {
        const a = patKeyOf("https://ew.example.com/remote/v1/blog");
        const b = patKeyOf("https://ew.example.com/remote/v1/wiki");
        expect(a).not.toBe(b);
        expect(a).toMatch(/^cmtx\.remote\.pat\.[0-9a-f]{8}$/u);
    });

    it("fingerprintOf：与 scopeOf 一致（8 位 hex）", () => {
        expect(fingerprintOf("https://a.com")).toMatch(/^[0-9a-f]{8}$/u);
    });

    it("getRemoteAdminUrl：显式配置优先，缺省推导 origin + /admin", () => {
        expect(getRemoteAdminUrl("https://ew.example.com/remote/v1/blog")).toBe("https://ew.example.com/admin");
        expect(getRemoteAdminUrl("not-a-url")).toBe("");
    });
});

describe("remote/config：SecretStorage/globalState", () => {
    beforeEach(() => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => def),
            update: vi.fn().mockResolvedValue(undefined),
        } as never);
    });

    it("PAT 存取按 scope key", async () => {
        const ctx = createContextMock();
        const baseUrl = "https://ew.example.com/remote/v1/blog";
        expect(await getRemoteToken(ctx, baseUrl)).toBeUndefined();
        await ctx.secrets.store(patKeyOf(baseUrl), "ewpat_test");
        expect(await getRemoteToken(ctx, baseUrl)).toBe("ewpat_test");
        // 其他 scope 读不到
        expect(await getRemoteToken(ctx, "https://ew.example.com/remote/v1/other")).toBeUndefined();
    });

    it("origin：首次生成并持久化，二次读取稳定", () => {
        const ctx = createContextMock();
        const first = getRemoteOrigin(ctx);
        expect(first).toMatch(/^cmtx-vscode-/u);
        expect(getRemoteOrigin(ctx)).toBe(first);
    });

    it("disconnect：清除当前 scope PAT", async () => {
        const ctx = createContextMock();
        const baseUrl = "https://ew.example.com/remote/v1/blog";
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.baseUrl" ? baseUrl : def)),
            update: vi.fn().mockResolvedValue(undefined),
        } as never);
        await ctx.secrets.store(patKeyOf(baseUrl), "ewpat_test");
        await disconnectRemote(ctx);
        expect(await getRemoteToken(ctx, baseUrl)).toBeUndefined();
    });
});

describe("remote/config：configureRemote 配置流", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => def),
            update: vi.fn().mockResolvedValue(undefined),
        } as never);
    });

    it("完整流：baseUrl + PAT → manifest 握手成功 → PAT 入 SecretStorage", async () => {
        const ctx = createContextMock();
        vi.mocked(vscode.window.showInputBox)
            .mockResolvedValueOnce("https://ew.example.com/remote/v1/blog")
            .mockResolvedValueOnce("ewpat_abcdefgh");
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response(JSON.stringify(VALID_MANIFEST), { status: 200 })),
        );

        const result = await configureRemote(ctx);
        expect(result).toBe("https://ew.example.com/remote/v1/blog");
        expect(await getRemoteToken(ctx, result!)).toBe("ewpat_abcdefgh");
        vi.unstubAllGlobals();
    });

    it("manifest 握手失败：不存 PAT，返回 undefined", async () => {
        const ctx = createContextMock();
        vi.mocked(vscode.window.showInputBox)
            .mockResolvedValueOnce("https://ew.example.com/remote/v1/blog")
            .mockResolvedValueOnce("ewpat_abcdefgh");
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));

        const result = await configureRemote(ctx);
        expect(result).toBeUndefined();
        expect(ctx.secrets.secretsMap.size).toBe(0);
        vi.unstubAllGlobals();
    });

    it("用户取消 baseUrl 输入：返回 undefined 且不触碰 secrets", async () => {
        const ctx = createContextMock();
        vi.mocked(vscode.window.showInputBox).mockResolvedValueOnce(undefined);
        const result = await configureRemote(ctx);
        expect(result).toBeUndefined();
        expect(ctx.secrets.store).not.toHaveBeenCalled();
    });

    it("baseUrl 尾斜杠规范化", async () => {
        const ctx = createContextMock();
        vi.mocked(vscode.window.showInputBox)
            .mockResolvedValueOnce("https://ew.example.com/remote/v1/blog/")
            .mockResolvedValueOnce("ewpat_abcdefgh");
        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue(new Response(JSON.stringify(VALID_MANIFEST), { status: 200 })),
        );
        const result = await configureRemote(ctx);
        expect(result).toBe("https://ew.example.com/remote/v1/blog");
        vi.unstubAllGlobals();
    });
});

describe("remote/config：getRemoteBaseUrl", () => {
    it("读取 cmtx.remote.baseUrl 并 trim", () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.baseUrl" ? "  https://x.com  " : def)),
        } as never);
        expect(getRemoteBaseUrl()).toBe("https://x.com");
    });
});
