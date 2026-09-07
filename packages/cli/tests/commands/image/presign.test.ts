import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import {
    builder,
    command,
    describe as commandDescribe,
    handler,
} from "../../../src/commands/image/presign.js";

const { mockLoadFromFile, mockFindDefaultConfig, mockResolveStorageAdapter, mockCreateAdapter } =
    vi.hoisted(() => ({
        mockLoadFromFile: vi.fn(),
        mockFindDefaultConfig: vi.fn(),
        mockResolveStorageAdapter: vi.fn(),
        mockCreateAdapter: vi.fn(),
    }));

const mockValidConfig = {
    rules: {
        "upload-images": {
            useStorage: "default",
        },
    },
    storages: {
        default: {
            provider: "aliyun-oss",
            config: {
                accessKeyId: "test-key",
                accessKeySecret: "test-secret",
                bucket: "test-bucket",
                region: "oss-cn-hangzhou",
            },
        },
    },
};

vi.mock("@cmtx/asset/config", () => {
    return {
        ConfigLoader: class {
            loadFromFile = mockLoadFromFile;
            findDefaultConfig = mockFindDefaultConfig;
            resolveStorageAdapter = mockResolveStorageAdapter;
        },
    };
});

vi.mock("@cmtx/storage/adapters/factory", () => ({
    createAdapter: mockCreateAdapter,
}));

describe("image presign command", () => {
    beforeEach(() => {
        mockLoadFromFile.mockReset();
        mockFindDefaultConfig.mockReset();
        mockResolveStorageAdapter.mockReset();
        mockCreateAdapter.mockReset();
        mockLoadFromFile.mockResolvedValue(mockValidConfig);
        mockFindDefaultConfig.mockResolvedValue(null);
        mockResolveStorageAdapter.mockResolvedValue({
            credentials: {
                provider: "aliyun-oss",
                accessKeyId: "test-key",
                accessKeySecret: "test-secret",
                region: "oss-cn-hangzhou",
                bucket: "test-bucket",
            },
        });
        mockCreateAdapter.mockResolvedValue({
            getSignedUrl: vi.fn().mockResolvedValue("https://signed.url/test.png"),
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should export command/describe/builder/handler", () => {
        expect(command).toBe("presign [input]");
        expect(commandDescribe).toBe("生成预签名 URL");
        expect(typeof builder).toBe("function");
        expect(typeof handler).toBe("function");
    });

    it("builder should invoke yargs methods", () => {
        const y = yargs([]);
        const result = builder(y as never);
        expect(result).toBe(y);
    });

    it("should fail when config file does not exist", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);
        mockLoadFromFile.mockRejectedValue(new Error("File not found"));

        await expect(
            handler({
                input: "/nonexistent/file.md",
                config: "/nonexistent/config.yaml",
                expires: 600,
                provider: "aliyun-oss",
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");
    });

    it("should generate signed URL for single URL with config", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const mockGetSignedUrl = vi
            .fn()
            .mockResolvedValue(
                "https://signed.url/test-bucket.oss-cn-hangzhou.aliyuncs.com/img.png?signature=abc",
            );
        mockCreateAdapter.mockResolvedValue({
            getSignedUrl: mockGetSignedUrl,
        });

        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({
            url: "https://test-bucket.oss-cn-hangzhou.aliyuncs.com/img.png",
            config: "/valid/config.yaml",
            expires: 3600,
            provider: "aliyun-oss",
            verbose: false,
        } as never);

        expect(mockGetSignedUrl).toHaveBeenCalledWith("img.png", 3600, { disposition: "inline" });
        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("预签名 URL");
        expect(output).toContain("signature=abc");
        logSpy.mockRestore();
    });

    it("should exit with code 1 when adapter lacks getSignedUrl", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        mockCreateAdapter.mockResolvedValue({});

        await expect(
            handler({
                url: "https://test-bucket.oss-cn-hangzhou.aliyuncs.com/img.png",
                config: "/valid/config.yaml",
                expires: 600,
                provider: "aliyun-oss",
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");
    });
});
