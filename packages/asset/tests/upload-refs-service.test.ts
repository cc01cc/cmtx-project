import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUploadService } from "../src/services/upload-service.js";
import type { StorageAdapter } from "@cmtx/storage";

const TEST_DIR = resolve(process.cwd(), ".test-upload-refs");

function createMockAdapter(): StorageAdapter {
    return {
        upload: vi
            .fn()
            .mockResolvedValue({ name: "test", url: "https://cdn.example.com/test.pdf" }),
        uploadBuffer: vi
            .fn()
            .mockResolvedValue({ name: "test", url: "https://cdn.example.com/test.pdf" }),
        exists: vi.fn().mockResolvedValue(false),
        buildUrl: vi.fn().mockImplementation((path: string) => `https://cdn.example.com/${path}`),
    } as unknown as StorageAdapter;
}

describe("uploadRefsInDocument", () => {
    beforeEach(async () => {
        await mkdir(TEST_DIR, { recursive: true });
        await writeFile(join(TEST_DIR, "photo.png"), Buffer.from([137, 80, 78, 71]));
        await writeFile(join(TEST_DIR, "report.pdf"), Buffer.from([37, 80, 68, 70]));
    });

    afterEach(async () => {
        await rm(TEST_DIR, { recursive: true, force: true });
    });

    it("上传 Markdown 链接引用的 PDF 并替换为云 URL", async () => {
        const doc = "See [report](report.pdf) for details.";
        const service = createUploadService({
            adapter: createMockAdapter(),
            namingTemplate: "{name}.{ext}",
            prefix: "files",
        });

        const result = await service.uploadRefsInDocument(doc, TEST_DIR);

        expect(result.succeeded).toBe(1);
        expect(result.content).not.toContain("report.pdf");
        expect(result.content).toContain("cdn.example.com");
    });

    it("同时处理图片引用和非图片引用", async () => {
        const doc = "![img](photo.png) and [doc](report.pdf)";
        const service = createUploadService({
            adapter: createMockAdapter(),
            namingTemplate: "{name}.{ext}",
            prefix: "files",
        });

        const result = await service.uploadRefsInDocument(doc, TEST_DIR);

        expect(result.succeeded).toBe(2);
    });

    it("无本地引用时返回空结果", async () => {
        const doc = "![img](https://remote.com/img.png)";
        const service = createUploadService({
            adapter: createMockAdapter(),
        });

        const result = await service.uploadRefsInDocument(doc, "/tmp/base");
        expect(result.succeeded).toBe(0);
        expect(result.content).toBe(doc);
    });

    it("上传 Markdown 图片引用的 PNG 并替换", async () => {
        const doc = "![photo](photo.png)";
        const service = createUploadService({
            adapter: createMockAdapter(),
            namingTemplate: "{name}.{ext}",
            prefix: "images",
        });

        const result = await service.uploadRefsInDocument(doc, TEST_DIR);

        expect(result.succeeded).toBe(1);
        expect(result.content).toContain("cdn.example.com");
    });
});
