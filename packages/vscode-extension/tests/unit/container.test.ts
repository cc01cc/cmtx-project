import { describe, expect, it } from "vitest";
import { createServiceRegistry } from "@cmtx/rule-engine/internal";
import { createVsCodeContainer, createStorageAdapterAsync } from "../../src/container.js";

describe("createVsCodeContainer", () => {
    const mockWorkspaceFolder = { uri: { fsPath: "/test" }, name: "test", index: 0 } as any;

    it("returns a ServiceRegistry instance", () => {
        const registry = createVsCodeContainer(null, null);
        expect(registry).toBeDefined();
        expect(registry.register).toBeInstanceOf(Function);
        expect(registry.get).toBeInstanceOf(Function);
    });

    it("returns empty registry when workspaceFolder is null", () => {
        const registry = createVsCodeContainer(null, { version: "v2" });
        expect(registry.getAllIds()).toEqual([]);
    });

    it("returns empty registry when config is null", () => {
        const registry = createVsCodeContainer(mockWorkspaceFolder, null);
        expect(registry.getAllIds()).toEqual([]);
    });

    it("returns empty registry when both workspaceFolder and config are provided (no services auto-registered)", () => {
        const registry = createVsCodeContainer(mockWorkspaceFolder, { version: "v2" });
        const ids = registry.getAllIds();
        expect(ids).toEqual([]);
    });
});

describe("createStorageAdapterAsync", () => {
    it("creates aliyun-oss adapter", async () => {
        const adapter = await createStorageAdapterAsync({
            adapter: "aliyun-oss",
            config: {
                bucket: "test",
                region: "oss-cn-hangzhou",
                accessKeyId: "key",
                accessKeySecret: "secret",
            },
        });
        expect(adapter).toBeDefined();
        expect(typeof adapter.upload).toBe("function");
    });

    it("creates tencent-cos adapter from secretId/secretKey (PLAN-279 regression)", async () => {
        const adapter = await createStorageAdapterAsync({
            adapter: "tencent-cos",
            config: {
                bucket: "test-1250000000",
                region: "ap-guangzhou",
                secretId: "key",
                secretKey: "secret",
            },
        });
        expect(adapter).toBeDefined();
        expect(typeof adapter.upload).toBe("function");
    });

    it("rejects tencent-cos config with legacy accessKeyId keys", async () => {
        await expect(
            createStorageAdapterAsync({
                adapter: "tencent-cos",
                config: {
                    bucket: "test-1250000000",
                    region: "ap-guangzhou",
                    accessKeyId: "key",
                    accessKeySecret: "secret",
                },
            }),
        ).rejects.toThrow("缺少腾讯云 COS 凭证");
    });

    it("rejects unsupported adapter", async () => {
        await expect(
            createStorageAdapterAsync({
                adapter: "unknown",
                config: {},
            }),
        ).rejects.toThrow("Unsupported storage adapter");
    });
});
