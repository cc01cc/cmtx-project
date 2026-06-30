import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { pack } from "../../src/pack/pack.js";
import { unpack } from "../../src/pack/unpack.js";
import { writeFileSync, mkdirSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("pack/unpack", () => {
    let testDir: string;

    beforeEach(() => {
        testDir = join(tmpdir(), `pack-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
        mkdirSync(testDir, { recursive: true });
    });

    afterEach(() => {
        rmSync(testDir, { recursive: true, force: true });
    });

    describe("pack", () => {
        it("should pack MD with local images", async () => {
            const mdContent = `# Test Article\n\n![diagram](./img/diagram.png)\n\nSome text.\n\n![cover](./cover.jpg)`;
            const mdPath = join(testDir, "article.md");
            mkdirSync(join(testDir, "img"), { recursive: true });
            writeFileSync(mdPath, mdContent);
            writeFileSync(join(testDir, "img", "diagram.png"), "fake-png-data");
            writeFileSync(join(testDir, "cover.jpg"), "fake-jpg-data");

            const result = await pack(mdPath);

            expect(result.assetCount).toBe(2);
            expect(result.manifest.version).toBe("v1");
            expect(result.manifest.main).toBe("index.md");
            expect(result.manifest.assets).toHaveLength(2);
            expect(existsSync(result.zipPath)).toBe(true);
        });

        it("should skip web URLs", async () => {
            const mdContent = `# Test\n\n![remote](https://example.com/img.png)\n\n![local](./local.png)`;
            const mdPath = join(testDir, "article.md");
            writeFileSync(mdPath, mdContent);
            writeFileSync(join(testDir, "local.png"), "fake-data");

            const result = await pack(mdPath);

            expect(result.assetCount).toBe(1);
            expect(result.manifest.assets[0].originalPath).toBe("./local.png");
        });

        it("should handle MD with no local images", async () => {
            const mdContent = `# Test\n\nNo images here.`;
            const mdPath = join(testDir, "article.md");
            writeFileSync(mdPath, mdContent);

            const result = await pack(mdPath);

            expect(result.assetCount).toBe(0);
            expect(result.manifest.assets).toHaveLength(0);
        });

        it("should respect skipFilter option", async () => {
            const mdContent = `# Test\n\n![a](./a.png)\n![b](./b.png)`;
            const mdPath = join(testDir, "article.md");
            writeFileSync(mdPath, mdContent);
            writeFileSync(join(testDir, "a.png"), "a-data");
            writeFileSync(join(testDir, "b.png"), "b-data");

            const result = await pack(mdPath, {
                skipFilter: (ref) => ref.includes("b.png"),
            });

            expect(result.assetCount).toBe(1);
            expect(result.manifest.assets[0].originalPath).toBe("./a.png");
        });
    });

    describe("unpack", () => {
        it("should unpack zip and restore files", async () => {
            const mdContent = `# Test\n\n![img](./img.png)`;
            const mdPath = join(testDir, "article.md");
            writeFileSync(mdPath, mdContent);
            writeFileSync(join(testDir, "img.png"), "image-data-12345");

            const packResult = await pack(mdPath);
            const outDir = join(testDir, "output");
            mkdirSync(outDir, { recursive: true });

            const unpackResult = await unpack(packResult.zipPath, { outputDir: outDir });

            expect(unpackResult.manifest.version).toBe("v1");
            expect(unpackResult.manifest.main).toBe("index.md");
            expect(existsSync(unpackResult.mainPath)).toBe(true);

            const restoredMd = readFileSync(unpackResult.mainPath, "utf-8");
            expect(restoredMd).toContain("# Test");
        });

        it("should not overwrite existing files by default", async () => {
            const mdContent = `# Test\n\n![img](./img.png)`;
            const mdPath = join(testDir, "article.md");
            writeFileSync(mdPath, mdContent);
            writeFileSync(join(testDir, "img.png"), "original-data");

            const packResult = await pack(mdPath);
            const outDir = join(testDir, "output");
            mkdirSync(outDir, { recursive: true });
            writeFileSync(join(outDir, "index.md"), "existing-content");

            const unpackResult = await unpack(packResult.zipPath, {
                outputDir: outDir,
                overwrite: false,
            });

            const content = readFileSync(unpackResult.mainPath, "utf-8");
            expect(content).toBe("existing-content");
        });
    });
});
