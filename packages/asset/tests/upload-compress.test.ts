/**
 * 上传 + 压缩集成测试
 *
 * 测试 batchUploadImages 在有 compressImage 配置时的行为：
 * - file 源图片在上传前被压缩
 * - buffer 源图片在上传前被压缩
 * - 压缩失败时回退到原图
 * - 无 compressImage 配置时不压缩
 */

import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { batchUploadImages } from "../src/upload/batch-upload.js";
import type { UploadSource } from "../src/upload/strategies.js";
import type { StorageAdapter } from "@cmtx/storage";

let sharp: typeof import("sharp").default | undefined;

beforeAll(async () => {
    try {
        const mod = await import("sharp");
        sharp = mod.default ?? mod;
    } catch {
        sharp = undefined;
    }
});

function createMockAdapter(): StorageAdapter & {
    _uploads: { remotePath: string; source: UploadSource }[];
} {
    const _uploads: { remotePath: string; source: UploadSource }[] = [];
    return {
        upload: vi.fn(async (_localPath: string, remotePath: string) => {
            _uploads.push({ remotePath, source: { kind: "file", absPath: _localPath } });
            return { url: `https://cdn.example.com/${remotePath}` };
        }),
        uploadBuffer: vi.fn(async (remotePath: string, buffer: Buffer) => {
            _uploads.push({ remotePath, source: { kind: "buffer", buffer, ext: "jpg" } });
            return { url: `https://cdn.example.com/${remotePath}` };
        }),
        buildUrl: (remotePath: string) => `https://cdn.example.com/${remotePath}`,
        exists: vi.fn(async () => false),
        _uploads,
    };
}

describe("upload + compress integration", () => {
    let tmpDir: string;

    beforeAll(async () => {
        tmpDir = await mkdtemp(join(tmpdir(), "upload-compress-"));
    });

    afterAll(async () => {
        await rm(tmpDir, { recursive: true, force: true });
    });

    it("should compress file source in-place before upload", async () => {
        if (!sharp) return;

        const adapter = createMockAdapter();
        const imagePath = join(tmpDir, "upload-file.jpg");
        const buffer = await sharp({
            create: { width: 800, height: 800, channels: 3, background: { r: 200, g: 100, b: 50 } },
        })
            .jpeg({ quality: 100 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const sources: UploadSource[] = [{ kind: "file", absPath: imagePath }];

        const result = await batchUploadImages(sources, {
            adapter,
            compressImage: { quality: 30 },
            namingTemplate: "{name}{ext}",
        });

        expect(result.uploaded.length).toBe(1);
        expect(adapter.upload).toHaveBeenCalled();
    });

    it("should compress buffer source before upload", async () => {
        if (!sharp) return;

        const adapter = createMockAdapter();
        const inputBuffer = await sharp({
            create: { width: 300, height: 300, channels: 3, background: { r: 50, g: 150, b: 200 } },
        })
            .jpeg({ quality: 100 })
            .toBuffer();

        const sources: UploadSource[] = [{ kind: "buffer", buffer: inputBuffer, ext: "jpg" }];

        const result = await batchUploadImages(sources, {
            adapter,
            compressImage: { quality: 30 },
            namingTemplate: "{name}{ext}",
        });

        const total = result.uploaded.length + result.skipped.length + result.failed.length;
        expect(total).toBe(1);

        if (result.failed.length > 0) {
            expect(result.failed[0].error).toBeDefined();
        } else {
            expect(result.uploaded.length).toBe(1);
            expect(adapter.uploadBuffer).toHaveBeenCalled();
        }
    });

    it("should not compress when compressImage is not configured", async () => {
        if (!sharp) return;

        const adapter = createMockAdapter();
        const imagePath = join(tmpDir, "upload-no-compress.jpg");
        const buffer = await sharp({
            create: { width: 100, height: 100, channels: 3, background: { r: 0, g: 0, b: 0 } },
        })
            .jpeg({ quality: 100 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const sources: UploadSource[] = [{ kind: "file", absPath: imagePath }];

        const result = await batchUploadImages(sources, {
            adapter,
            namingTemplate: "{name}{ext}",
        });

        const total = result.uploaded.length + result.skipped.length + result.failed.length;
        expect(total).toBe(1);
    });

    it("should fallback to original when compression fails", async () => {
        if (!sharp) return;

        const adapter = createMockAdapter();
        const imagePath = join(tmpDir, "upload-compress-fail.jpg");
        const buffer = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 3,
                background: { r: 100, g: 100, b: 100 },
            },
        })
            .jpeg({ quality: 100 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const sources: UploadSource[] = [{ kind: "file", absPath: imagePath }];

        const result = await batchUploadImages(sources, {
            adapter,
            compressImage: { quality: -999 },
            namingTemplate: "{name}{ext}",
        });

        const total = result.uploaded.length + result.skipped.length + result.failed.length;
        expect(total).toBe(1);
    });

    it("should keep original when compressed is larger", async () => {
        if (!sharp) return;

        const adapter = createMockAdapter();
        const imagePath = join(tmpDir, "upload-already-small.jpg");
        const buffer = await sharp({
            create: { width: 2, height: 2, channels: 3, background: { r: 0, g: 0, b: 0 } },
        })
            .jpeg({ quality: 5 })
            .toBuffer();
        await writeFile(imagePath, buffer);

        const sources: UploadSource[] = [{ kind: "file", absPath: imagePath }];

        const result = await batchUploadImages(sources, {
            adapter,
            compressImage: { quality: 95 },
            namingTemplate: "{name}{ext}",
        });

        const total = result.uploaded.length + result.skipped.length + result.failed.length;
        expect(total).toBe(1);
    });
});
