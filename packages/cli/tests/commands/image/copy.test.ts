import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import { builder, command, description, handler } from "../../../src/commands/image/copy.js";

const {
    mockLoadFromFile,
    mockFindDefaultConfig,
    mockCreateUrlParser,
    mockCreateTransferService,
    mockResolveStorageAdapter,
    mockCreateAdapter,
} = vi.hoisted(() => ({
    mockLoadFromFile: vi.fn(),
    mockFindDefaultConfig: vi.fn(),
    mockCreateUrlParser: vi.fn(),
    mockCreateTransferService: vi.fn(),
    mockResolveStorageAdapter: vi.fn(),
    mockCreateAdapter: vi.fn(),
}));

vi.mock("@cmtx/asset", () => ({
    createTransferService: mockCreateTransferService,
}));

vi.mock("@cmtx/asset/transfer", () => ({
    createUrlParser: mockCreateUrlParser,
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

describe("image copy command", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-copy-"));
        mockLoadFromFile.mockReset();
        mockFindDefaultConfig.mockReset();
        mockResolveStorageAdapter.mockReset();
        mockCreateAdapter.mockReset();
        mockCreateUrlParser.mockReset();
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
        mockCreateUrlParser.mockReturnValue({
            parseSourceUrls: vi.fn().mockReturnValue([]),
        });
        mockCreateTransferService.mockReturnValue({
            transferImages: vi.fn().mockResolvedValue({
                content: "# Test\n\n![img](http://example.com/img.png)",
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
        expect(command).toBe("copy <filePath>");
        expect(description).toBe("复制 Markdown 文件中的远程图片到目标存储（源文件保留）");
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

    it("should run dry-run with config and log preview", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const mdPath = join(testDir, "article.md");
        await writeFile(mdPath, "# Test\n\n![img](http://example.com/img.png)");

        mockCreateUrlParser.mockReturnValue({
            parseSourceUrls: vi.fn().mockReturnValue([
                {
                    originalUrl: "http://example.com/img.png",
                    remotePath: "img.png",
                    isMatch: true,
                },
            ]),
        });

        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({
            filePath: mdPath,
            dryRun: true,
            concurrency: 5,
            overwrite: false,
            format: "table",
            verbose: false,
            config: join(testDir, "cmtx.config.yaml"),
        } as never);

        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("预览结果");
        logSpy.mockRestore();
    });

    it("should execute copy with config and print results", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const mdPath = join(testDir, "article.md");
        await writeFile(mdPath, "# Test\n\n![img](http://example.com/img.png)");

        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({
            filePath: mdPath,
            dryRun: false,
            concurrency: 5,
            overwrite: false,
            format: "table",
            verbose: false,
            config: join(testDir, "cmtx.config.yaml"),
        } as never);

        expect(mockResolveStorageAdapter).toHaveBeenCalled();
        expect(mockCreateAdapter).toHaveBeenCalledTimes(2);
        expect(mockCreateTransferService).toHaveBeenCalled();
        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("复制完成");
        logSpy.mockRestore();
    });
});
