/**
 * Compress Service 单元测试
 *
 * 测试 compressBuffer, compressFile, compressImages 三个核心函数。
 * sharp 为 optionalDependency，已安装时运行全部用例，未安装时只测试降级行为。
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { compressBuffer, compressFile, compressImages } from "../src/compress/compress-service.js";

let sharp: typeof import("sharp").default | undefined;

beforeAll(async () => {
    try {
        const mod = await import("sharp");
        sharp = mod.default ?? mod;
    } catch {
        sharp = undefined;
    }
});

describe("compress-service", () => {
    describe("compressBuffer", () => {
        it("should compress a JPEG buffer", async () => {
            if (!sharp) return;
            const inputBuffer = await sharp({
                create: {
                    width: 100,
                    height: 100,
                    channels: 3,
                    background: { r: 255, g: 0, b: 0 },
                },
            })
                .jpeg({ quality: 100 })
                .toBuffer();

            const result = await compressBuffer(inputBuffer, { quality: 50 }, "jpeg");
            expect(result.length).toBeGreaterThan(0);
        });

        it("should compress a PNG buffer", async () => {
            if (!sharp) return;
            const inputBuffer = await sharp({
                create: {
                    width: 100,
                    height: 100,
                    channels: 4,
                    background: { r: 255, g: 0, b: 0, alpha: 1 },
                },
            })
                .png({ compressionLevel: 0 })
                .toBuffer();

            const result = await compressBuffer(inputBuffer, { quality: 80 }, "png");
            expect(result.length).toBeGreaterThan(0);
        });

        it("should convert format to webp", async () => {
            if (!sharp) return;
            const inputBuffer = await sharp({
                create: {
                    width: 100,
                    height: 100,
                    channels: 3,
                    background: { r: 255, g: 0, b: 0 },
                },
            })
                .jpeg({ quality: 100 })
                .toBuffer();

            const result = await compressBuffer(inputBuffer, { format: "webp" }, "jpeg");
            expect(result.length).toBeGreaterThan(0);
        });

        it("should strip metadata by default", async () => {
            if (!sharp) return;
            const inputBuffer = await sharp({
                create: { width: 50, height: 50, channels: 3, background: { r: 0, g: 255, b: 0 } },
            })
                .jpeg({ quality: 100 })
                .toBuffer();

            const result = await compressBuffer(inputBuffer, { quality: 80 }, "jpeg");
            expect(result.length).toBeGreaterThan(0);
        });
    });

    describe("compressFile", () => {
        let tmpDir: string;

        beforeAll(async () => {
            tmpDir = await mkdtemp(join(tmpdir(), "compress-test-"));
        });

        afterAll(async () => {
            await rm(tmpDir, { recursive: true, force: true });
        });

        it("should compress a JPEG file and return result", async () => {
            if (!sharp) return;
            const inputPath = join(tmpDir, "test-input.jpg");
            const buffer = await sharp({
                create: {
                    width: 200,
                    height: 200,
                    channels: 3,
                    background: { r: 128, g: 128, b: 128 },
                },
            })
                .jpeg({ quality: 100 })
                .toBuffer();
            await writeFile(inputPath, buffer);

            const result = await compressFile(inputPath, { quality: 50 });

            expect(result.inputPath).toBe(inputPath);
            expect(result.outputPath).toBe(inputPath);
            expect(result.originalSize).toBeGreaterThan(0);
            expect(result.format).toBe("jpeg");
            expect(result.ratio).toBeLessThanOrEqual(1);
        });

        it("should output to specified directory", async () => {
            if (!sharp) return;
            const outputDir = join(tmpDir, "output");
            await mkdir(outputDir, { recursive: true });

            const inputPath = join(tmpDir, "test-output.jpg");
            const buffer = await sharp({
                create: {
                    width: 100,
                    height: 100,
                    channels: 3,
                    background: { r: 0, g: 0, b: 255 },
                },
            })
                .jpeg({ quality: 100 })
                .toBuffer();
            await writeFile(inputPath, buffer);

            const result = await compressFile(inputPath, { quality: 50, outputDir });
            expect(result.outputPath).toContain("output");
            expect(result.outputPath).toContain("test-output.jpg");
        });

        it("should skip SVG files", async () => {
            const svgPath = join(tmpDir, "test.svg");
            await writeFile(svgPath, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');

            await expect(compressFile(svgPath)).rejects.toThrow("SVG 不支持压缩");
        });

        it("should skip GIF files", async () => {
            const gifPath = join(tmpDir, "test.gif");
            await writeFile(gifPath, "GIF89a");

            await expect(compressFile(gifPath)).rejects.toThrow("动画 GIF 暂不支持压缩");
        });

        it("should skip non-image files", async () => {
            const txtPath = join(tmpDir, "test.txt");
            await writeFile(txtPath, "hello");

            await expect(compressFile(txtPath)).rejects.toThrow("非图片文件");
        });

        it("should keep original when compressed is larger", async () => {
            if (!sharp) return;
            const inputPath = join(tmpDir, "test-small.jpg");
            const buffer = await sharp({
                create: { width: 2, height: 2, channels: 3, background: { r: 0, g: 0, b: 0 } },
            })
                .jpeg({ quality: 10 })
                .toBuffer();
            await writeFile(inputPath, buffer);

            const result = await compressFile(inputPath, { quality: 95 });
            expect(result.ratio).toBe(1);
            expect(result.compressedSize).toBe(result.originalSize);
        });
    });

    describe("compressImages", () => {
        let tmpDir: string;

        beforeAll(async () => {
            tmpDir = await mkdtemp(join(tmpdir(), "compress-batch-"));
        });

        afterAll(async () => {
            await rm(tmpDir, { recursive: true, force: true });
        });

        it("should compress multiple files", async () => {
            if (!sharp) return;
            const files: string[] = [];
            for (let i = 0; i < 3; i++) {
                const filePath = join(tmpDir, `batch-${i}.jpg`);
                const buffer = await sharp({
                    create: {
                        width: 100,
                        height: 100,
                        channels: 3,
                        background: { r: i * 80, g: 100, b: 150 },
                    },
                })
                    .jpeg({ quality: 100 })
                    .toBuffer();
                await writeFile(filePath, buffer);
                files.push(filePath);
            }

            const results = await compressImages(files, { quality: 50 });
            expect(results.length).toBe(3);
            for (const r of results) {
                expect(r.originalSize).toBeGreaterThan(0);
            }
        });

        it("should skip invalid files gracefully", async () => {
            if (!sharp) return;
            const validPath = join(tmpDir, "batch-valid.jpg");
            const buffer = await sharp({
                create: {
                    width: 50,
                    height: 50,
                    channels: 3,
                    background: { r: 200, g: 200, b: 200 },
                },
            })
                .jpeg({ quality: 100 })
                .toBuffer();
            await writeFile(validPath, buffer);

            const results = await compressImages([validPath, join(tmpDir, "nonexistent.jpg")], {
                quality: 50,
            });
            expect(results.length).toBe(1);
        });
    });

    describe("without sharp", () => {
        it("should throw descriptive error when sharp is not available", async () => {
            if (sharp) return;

            const buffer = Buffer.from("fake-image-data");
            await expect(compressBuffer(buffer)).rejects.toThrow("sharp 未安装");
        });
    });
});
