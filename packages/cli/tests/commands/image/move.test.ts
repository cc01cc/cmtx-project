import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import { builder, command, description, handler } from "../../../src/commands/image/move.js";

const {
    mockLoadFromFile,
    mockFindDefaultConfig,
    mockCreateTransferService,
    mockResolveStorageAdapter,
    mockCreateAdapter,
} = vi.hoisted(() => ({
    mockLoadFromFile: vi.fn(),
    mockFindDefaultConfig: vi.fn(),
    mockCreateTransferService: vi.fn(),
    mockResolveStorageAdapter: vi.fn(),
    mockCreateAdapter: vi.fn(),
}));

vi.mock("@cmtx/asset", () => ({
    createTransferService: mockCreateTransferService,
}));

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

describe("image move command", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-move-"));
        mockLoadFromFile.mockReset();
        mockFindDefaultConfig.mockReset();
        mockResolveStorageAdapter.mockReset();
        mockCreateAdapter.mockReset();
        mockCreateTransferService.mockReset();

        mockLoadFromFile.mockResolvedValue({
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
        });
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
            upload: vi.fn().mockResolvedValue(undefined),
            download: vi.fn().mockResolvedValue(Buffer.from("test")),
            delete: vi.fn().mockResolvedValue(undefined),
            list: vi.fn().mockResolvedValue([]),
            getSignedUrl: vi.fn().mockResolvedValue("https://signed.url/test"),
        });
        mockCreateTransferService.mockReturnValue({
            transferImages: vi.fn().mockResolvedValue({
                content: "# Moved\n\n![img](http://example.com/img.png)",
                succeeded: 1,
                failed: 0,
                skipped: 0,
                errors: [],
            }),
        });
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await rm(testDir, { recursive: true, force: true });
    });

    it("should export command/describe/builder/handler", () => {
        expect(command).toBe("move <filePath>");
        expect(description).toBe("移动 Markdown 文件中的远程图片到目标存储（源文件删除）");
        expect(typeof builder).toBe("function");
        expect(typeof handler).toBe("function");
    });

    it("builder should invoke yargs methods", () => {
        const y = yargs([]);
        const result = builder(y as never);
        expect(result).toBe(y);
    });

    it("should fail when no config or env vars provided", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            handler({
                filePath: "/nonexistent.md",
                dryRun: false,
                concurrency: 5,
                overwrite: false,
                format: "table",
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");
    });

    it("should execute move with config and call transfer service with deleteSource=true", async () => {
        const mdPath = join(testDir, "article.md");
        await writeFile(mdPath, "# Test\n\n![img](http://example.com/img.png)");

        await handler({
            filePath: mdPath,
            dryRun: false,
            concurrency: 5,
            overwrite: false,
            format: "table",
            verbose: false,
            config: join(testDir, "cmtx.config.yaml"),
        } as never);

        expect(mockCreateTransferService).toHaveBeenCalledWith(
            expect.objectContaining({ deleteSource: true }),
        );
        expect(mockCreateAdapter).toHaveBeenCalledTimes(2);
    });
});
