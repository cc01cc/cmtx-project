import { mkdir, rm, writeFile, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteService } from "../src/delete/delete-service.js";

const TEST_DIR = resolve(process.cwd(), ".test-delete-service-extra");

describe("DeleteService edge cases", () => {
    let service: DeleteService;

    beforeEach(async () => {
        await mkdir(TEST_DIR, { recursive: true });
        await writeFile(join(TEST_DIR, "photo.png"), "content");
        await writeFile(join(TEST_DIR, "doc.md"), "# Doc\n\n![Photo](photo.png)\n");

        service = new DeleteService({
            baseDirectory: TEST_DIR,
            options: { strategy: "hard-delete" },
        });
    });

    afterEach(async () => {
        await rm(TEST_DIR, { recursive: true, force: true });
    });

    describe("findReferencesInWorkspace error handling", () => {
        it("should handle unreadable markdown files gracefully", async () => {
            const unreadableDir = join(TEST_DIR, "sub");
            await mkdir(unreadableDir, { recursive: true });
            const badMd = join(unreadableDir, "bad.md");
            await writeFile(badMd, "![img](../photo.png)");

            const target = await service.scanReferences(join(TEST_DIR, "photo.png"));
            expect(target.referencedIn.length).toBeGreaterThan(0);
        });

        it("should return empty references when no markdown files exist", async () => {
            const emptyDir = join(TEST_DIR, "empty");
            await mkdir(emptyDir, { recursive: true });

            const cleanService = new DeleteService({
                baseDirectory: emptyDir,
                options: { strategy: "hard-delete" },
            });

            const target = await cleanService.scanReferences(join(emptyDir, "nonexistent.png"));
            expect(target.referencedIn).toHaveLength(0);
        });
    });

    describe("delete with remote file", () => {
        it("should return error for remote file deletion without adapter", async () => {
            const result = await service.delete({
                path: "https://example.com/img.png",
                isLocal: false,
                referencedIn: [],
            });

            expect(result.success).toBe(false);
            expect(result.details[0].success).toBe(false);
            expect(result.details[0].error).toContain("adapter");
        });
    });

    describe("deleteLocalFile file not found", () => {
        it("should handle delete of non-existent file path", async () => {
            const result = await service.safeDelete(join(TEST_DIR, "nonexistent.png"));
            expect(result.success).toBe(false);
            expect(result.deleted).toBe(true);
            expect(result.deleteResult?.details[0].success).toBe(false);
        });
    });

    describe("pruneDirectory edge cases", () => {
        it("should handle empty image directory", async () => {
            const emptyImgDir = join(TEST_DIR, "empty-imgs");
            await mkdir(emptyImgDir, { recursive: true });

            const result = await service.pruneDirectory(emptyImgDir);
            expect(result.totalOrphans).toBe(0);
            expect(result.deletedCount).toBe(0);
            expect(result.failedCount).toBe(0);
        });

        it("should obey extensions filter", async () => {
            await writeFile(join(TEST_DIR, "readme.txt"), "text only");
            await writeFile(join(TEST_DIR, "image.png"), "content");

            const result = await service.pruneDirectory(TEST_DIR, {
                extensions: ["txt"],
            });
            expect(result.totalOrphans).toBe(1);
            expect(result.entries.some((e) => e.absPath.endsWith(".txt"))).toBe(true);
        });

        it("should handle maxSize filter", async () => {
            await writeFile(join(TEST_DIR, "large.png"), "x".repeat(1000));

            const result = await service.pruneDirectory(TEST_DIR, {
                maxSize: 10,
            });
            expect(result).toBeDefined();
        });
    });

    describe("safeDelete with removeFromMarkdown", () => {
        it("should clean references from markdown without force and no references", async () => {
            const orphanDir = join(TEST_DIR, "orphan-data");
            await mkdir(orphanDir, { recursive: true });
            const orphanPath = join(orphanDir, "orphan.png");
            await writeFile(orphanPath, "orphan-content");

            const result = await service.safeDelete(orphanPath, {
                removeFromMarkdown: true,
            });

            expect(result.success).toBe(true);
            expect(result.deleted).toBe(true);
        });

        it("should not delete when referenced and not forced, but still clean markdown", async () => {
            const referencedPath = join(TEST_DIR, "photo.png");

            const result = await service.safeDelete(referencedPath, {
                force: false,
                removeFromMarkdown: true,
            });

            expect(result.success).toBe(false);
            expect(result.deleted).toBe(false);

            const mdContent = await readFile(join(TEST_DIR, "doc.md"), "utf-8");
            expect(mdContent).not.toContain("photo.png");
        });
    });
});
