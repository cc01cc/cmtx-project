import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — pack/unpack", () => {
    let testDir: string;

    beforeEach(() => {
        testDir = join(
            tmpdir(),
            `cli-pack-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        );
        mkdirSync(testDir, { recursive: true });
    });

    afterEach(() => {
        rmSync(testDir, { recursive: true, force: true });
    });

    it("cmtx pack creates zip with manifest", () => {
        mkdirSync(join(testDir, "img"), { recursive: true });
        writeFileSync(
            join(testDir, "article.md"),
            `# Title\n\n![diagram](./img/diagram.png)\n\nText.`,
        );
        writeFileSync(join(testDir, "img", "diagram.png"), "fake-png-data");

        const out = execSync(`node ${CLI} pack ${join(testDir, "article.md")}`, {
            encoding: "utf-8",
        });
        expect(out).toContain("打包完成");
        expect(existsSync(join(testDir, "article.zip"))).toBe(true);
    });

    it("cmtx pack with --output writes to specified path", () => {
        writeFileSync(join(testDir, "article.md"), `# Title\n\nNo images.`);

        const outPath = join(testDir, "custom.zip");
        const out = execSync(`node ${CLI} pack ${join(testDir, "article.md")} -o ${outPath}`, {
            encoding: "utf-8",
        });
        expect(out).toContain("打包完成");
        expect(existsSync(outPath)).toBe(true);
    });

    it("cmtx unpack restores files from zip", () => {
        mkdirSync(join(testDir, "img"), { recursive: true });
        writeFileSync(
            join(testDir, "article.md"),
            `# Title\n\n![img](./img/photo.png)\n\nContent.`,
        );
        writeFileSync(join(testDir, "img", "photo.png"), "photo-data-12345");

        execSync(`node ${CLI} pack ${join(testDir, "article.md")}`, { encoding: "utf-8" });

        const outDir = join(testDir, "output");
        mkdirSync(outDir, { recursive: true });
        const out = execSync(`node ${CLI} unpack ${join(testDir, "article.zip")} -o ${outDir}`, {
            encoding: "utf-8",
        });
        expect(out).toContain("解包完成");
        expect(existsSync(join(outDir, "index.md"))).toBe(true);
    });
});
