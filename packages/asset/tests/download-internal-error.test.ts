import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DownloadService } from "../src/download/download-service.js";

describe("DownloadService internal error paths", () => {
    let tempDir: string;

    beforeEach(async () => {
        tempDir = await mkdtemp(join(tmpdir(), "cmtx-dl-internal-"));
    });

    afterEach(async () => {
        await rm(tempDir, { recursive: true, force: true });
    });

    describe("downloadFromMarkdown file not found", () => {
        it("should reject when markdown file does not exist", async () => {
            const service = new DownloadService({
                options: { outputDir: tempDir },
            });
            await expect(
                service.downloadFromMarkdown(join(tempDir, "nonexistent.md")),
            ).rejects.toThrow();
        });
    });

    describe("downloadSingleUrl edge cases", () => {
        it("should handle sequence number parameter", async () => {
            const service = new DownloadService({
                options: { outputDir: tempDir },
            });
            const result = await service.downloadSingleUrl("not-a-url", tempDir, 5);
            expect(result.success).toBe(false);
            expect(result.error).toBe("Invalid URL");
        });

        it("should return error for invalid URL with default sequence", async () => {
            const service = new DownloadService({
                options: { outputDir: tempDir },
            });
            const result = await service.downloadSingleUrl("not-a-url", tempDir);
            expect(result.success).toBe(false);
            expect(result.error).toBe("Invalid URL");
        });
    });

    describe("overwrite option", () => {
        it("should handle overwrite=false without error", async () => {
            const service = new DownloadService({
                options: {
                    outputDir: tempDir,
                    overwrite: false,
                },
            });
            const result = await service.downloadFromContent("No images here");
            expect(result.total).toBe(0);
        });
    });

    describe("downloadService error result items", () => {
        it("should return success count for content with no images", async () => {
            const service = new DownloadService({
                options: { outputDir: tempDir },
            });
            const result = await service.downloadFromContent("Just text, no markdown");
            expect(result.succeeded).toBe(0);
            expect(result.failed).toBe(0);
            expect(result.skipped).toBe(0);
            expect(result.total).toBe(0);
            expect(result.items).toHaveLength(0);
        });
    });

    describe("progress callback", () => {
        it("should handle onProgress callback without error", async () => {
            const progressCalls: any[] = [];
            const service = new DownloadService({
                options: {
                    outputDir: tempDir,
                    onProgress: (p) => progressCalls.push(p),
                },
            });
            await service.downloadFromContent("No images");
            expect(progressCalls).toHaveLength(0);
        });
    });
});
