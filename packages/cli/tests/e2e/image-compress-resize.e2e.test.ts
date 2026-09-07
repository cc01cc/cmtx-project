import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — image compress", () => {
    let tmpDir: string;

    beforeAll(async () => {
        tmpDir = await mkdtemp(join(tmpdir(), "e2e-compress-"));
    });

    afterAll(async () => {
        await rm(tmpDir, { recursive: true, force: true });
    });

    it("compress single image file", async () => {
        let sharp: typeof import("sharp") | undefined;
        try {
            sharp = await import("sharp");
        } catch {
            return;
        }

        const imagePath = join(tmpDir, "test-photo.jpg");
        const buffer = await sharp
            .default({
                create: {
                    width: 400,
                    height: 400,
                    channels: 3,
                    background: { r: 128, g: 128, b: 128 },
                },
            })
            .jpeg({ quality: 100 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const out = execSync(`node ${CLI} image compress ${imagePath} --quality 30`, {
            encoding: "utf-8",
        });
        expect(out).toContain("压缩完成");
    });

    it("compress directory of images", async () => {
        let sharp: typeof import("sharp") | undefined;
        try {
            sharp = await import("sharp");
        } catch {
            return;
        }

        const imgDir = join(tmpDir, "images");
        await mkdir(imgDir, { recursive: true });

        for (let i = 0; i < 3; i++) {
            const buffer = await sharp
                .default({
                    create: {
                        width: 200,
                        height: 200,
                        channels: 3,
                        background: { r: i * 80, g: 100, b: 150 },
                    },
                })
                .jpeg({ quality: 100 })
                .toBuffer();
            await writeFile(join(tmpDir, "images", `img-${i}.jpg`), buffer);
        }

        const out = execSync(`node ${CLI} image compress ${imgDir} --quality 50`, {
            encoding: "utf-8",
        });
        expect(out).toContain("压缩完成");
        expect(out).toContain("文件数：3");
    });

    it("compress with --output directory", async () => {
        let sharp: typeof import("sharp") | undefined;
        try {
            sharp = await import("sharp");
        } catch {
            return;
        }

        const imagePath = join(tmpDir, "output-test.jpg");
        const buffer = await sharp
            .default({
                create: {
                    width: 200,
                    height: 200,
                    channels: 3,
                    background: { r: 200, g: 100, b: 50 },
                },
            })
            .jpeg({ quality: 100 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const outputDir = join(tmpDir, "compressed");
        const out = execSync(
            `node ${CLI} image compress ${imagePath} --quality 50 --output ${outputDir}`,
            {
                encoding: "utf-8",
            },
        );
        expect(out).toContain("压缩完成");
    });

    it("compress skips SVG files", async () => {
        const svgPath = join(tmpDir, "test.svg");
        await writeFile(
            svgPath,
            '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100"/></svg>',
        );

        try {
            execSync(`node ${CLI} image compress ${svgPath}`, { encoding: "utf-8" });
        } catch (e: unknown) {
            const err = e as { stderr?: string; stdout?: string };
            const output = (err.stderr || "") + (err.stdout || "");
            expect(output).toContain("SVG");
        }
    });
});

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — image resize", () => {
    let tmpDir: string;

    beforeAll(async () => {
        tmpDir = await mkdtemp(join(tmpdir(), "e2e-resize-"));
    });

    afterAll(async () => {
        await rm(tmpDir, { recursive: true, force: true });
    });

    it("resize images in markdown file", async () => {
        const mdContent = `# Test\n\n![photo](./photo.jpg)\n`;
        const mdPath = join(tmpDir, "article.md");
        await writeFile(mdPath, mdContent);

        const out = execSync(`node ${CLI} image resize ${mdPath} --width 800`, {
            encoding: "utf-8",
        });
        expect(out).toBeTruthy();
    });

    it("resize with --widths and --direction", async () => {
        const mdContent = `# Test\n\n<img src="./photo.jpg" width="1200">\n`;
        const mdPath = join(tmpDir, "article-widths.md");
        await writeFile(mdPath, mdContent);

        const out = execSync(
            `node ${CLI} image resize ${mdPath} --widths 360,480,640,800 --direction out`,
            {
                encoding: "utf-8",
            },
        );
        expect(out).toBeTruthy();
    });
});
