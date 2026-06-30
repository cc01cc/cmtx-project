import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import {
    builder,
    command,
    describe as commandDescribe,
    handler,
} from "../../../src/commands/image/download.js";

vi.mock("@cmtx/asset/download", () => ({
    createDownloadService: vi.fn(() => ({
        downloadFromMarkdown: vi.fn().mockResolvedValue({
            total: 3,
            succeeded: 3,
            failed: 0,
            skipped: 0,
            items: [
                {
                    success: true,
                    skipped: false,
                    fileName: "img1.png",
                    size: 102400,
                },
                {
                    success: true,
                    skipped: false,
                    fileName: "img2.png",
                    size: 204800,
                },
                {
                    success: true,
                    skipped: false,
                    fileName: "img3.png",
                    size: 51200,
                },
            ],
            errors: [],
        }),
    })),
}));

describe("image download command", () => {
    beforeEach(() => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should export command/describe/builder/handler", () => {
        expect(command).toBe("download <input>");
        expect(commandDescribe).toBe("下载 Markdown 中的远程图片到本地");
        expect(typeof builder).toBe("function");
        expect(typeof handler).toBe("function");
    });

    it("builder should invoke yargs methods", () => {
        const y = yargs([]);
        const result = builder(y as never);
        expect(result).toBe(y);
    });

    it("dry-run mode should complete without error", async () => {
        await expect(
            handler({
                input: "/nonexistent/test.md",
                outputDir: "/tmp/output",
                "dry-run": true,
                verbose: false,
            } as never),
        ).resolves.toBeUndefined();
    });

    it("should fail without dry-run and nonexistent input", async () => {
        await expect(
            handler({
                input: "/nonexistent/test.md",
                outputDir: "/tmp/output",
                "dry-run": false,
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");
    });

    it("should print download summary on success", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await expect(
            handler({
                input: "/tmp/test-exists.md",
                outputDir: "/tmp/output",
                "dry-run": false,
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");

        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("下载完成");
        expect(output).toContain("成功");
        logSpy.mockRestore();
    });
});
