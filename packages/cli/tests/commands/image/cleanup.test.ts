import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import {
    builder,
    command,
    describe as commandDescribe,
    handler,
} from "../../../src/commands/image/cleanup.js";

const { mockAnalyzeDir, mockPruneDir } = vi.hoisted(() => ({
    mockAnalyzeDir: vi.fn(),
    mockPruneDir: vi.fn(),
}));

vi.mock("@cmtx/asset", () => {
    return {
        DeleteService: class {
            pruneDirectory = mockPruneDir;
        },
        resolveBaseDirectory: vi.fn(() => "/tmp/test-base-dir"),
    };
});

vi.mock("@cmtx/asset/file", () => {
    return {
        FileService: class {
            analyzeDirectory = mockAnalyzeDir;
        },
    };
});

vi.mock("../../utils/config-loader.js", () => ({
    loadConfig: vi.fn().mockResolvedValue({}),
    mergeWithEnv: vi.fn((c: unknown) => c),
}));

describe("image cleanup command", () => {
    beforeEach(() => {
        mockAnalyzeDir.mockReset();
        mockPruneDir.mockReset();
        mockAnalyzeDir.mockResolvedValue({ images: [] });
        mockPruneDir.mockResolvedValue({
            deletedCount: 0,
            failedCount: 0,
            skippedCount: 0,
            freedSize: 0,
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should export command/describe/builder/handler", () => {
        expect(command).toBe("cleanup [searchDir]");
        expect(commandDescribe).toBe("清理未被 Markdown 引用的图片");
        expect(typeof builder).toBe("function");
        expect(typeof handler).toBe("function");
    });

    it("builder should invoke yargs methods", () => {
        const y = yargs([]);
        const result = builder(y as never);
        expect(result).toBe(y);
    });

    it("should scan directory and complete without error", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({ searchDir: process.cwd(), verbose: false } as never);

        expect(logSpy).toHaveBeenCalled();
        logSpy.mockRestore();
    });

    it("should report no orphan images found", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({ verbose: false } as never);

        expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("没有发现未引用的图片"));
        logSpy.mockRestore();
    });

    it("should show dry-run warning when orphan images exist", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        mockAnalyzeDir.mockResolvedValue({
            images: [
                {
                    type: "local",
                    orphan: true,
                    fileSize: 1024,
                    absPath: "/tmp/test-base-dir/img.png",
                    path: "img.png",
                    fileName: "img.png",
                },
            ],
        });

        await handler({ dryRun: true, verbose: false } as never);

        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("DRY-RUN");
        logSpy.mockRestore();
    });

    it("should delete orphan images with yes flag", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        vi.spyOn(process, "exit").mockImplementation((() => {
            // no-op to prevent handler catch from catching the throw
        }) as never);
        mockAnalyzeDir.mockResolvedValue({
            images: [
                {
                    type: "local",
                    orphan: true,
                    fileSize: 2048,
                    absPath: "/tmp/test-base-dir/img.png",
                    path: "img.png",
                    fileName: "img.png",
                },
            ],
        });
        mockPruneDir.mockResolvedValue({
            deletedCount: 1,
            failedCount: 0,
            skippedCount: 0,
            freedSize: 2048,
        });

        await handler({ yes: true, verbose: false } as never);

        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("已删除");
        expect(output).toContain("1");
        logSpy.mockRestore();
    });
});
