import { describe, expect, it, vi } from "vitest";
import {
    uploadImagesRule,
    downloadImagesRule,
    deleteImageRule,
    cleanupImagesRule,
    resizeImageRule,
    transferImagesRule,
} from "../src/rules/built-in/image-rules.js";
import type { RuleContext } from "../src/rules/rule-types.js";
import type { ServiceRegistry } from "../src/rules/service-registry.js";

function createMockRegistry(services: Record<string, unknown>): ServiceRegistry {
    return {
        get: (id: string) => services[id] as never,
        register: vi.fn(),
        has: (id: string) => id in services,
        getAllIds: () => Object.keys(services),
    };
}

function context(overrides?: Partial<RuleContext>): RuleContext {
    return {
        document: overrides?.document ?? "test",
        filePath: overrides?.filePath ?? "/test.md",
        baseDirectory: overrides?.baseDirectory,
        services: overrides?.services ?? createMockRegistry({}),
    };
}

describe("uploadImagesRule", () => {
    it("should skip when upload is disabled", async () => {
        const result = await uploadImagesRule.execute(context(), { upload: false });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("未启用上传");
    });

    it("should skip when UploadService is missing", async () => {
        const result = await uploadImagesRule.execute(context());
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("缺少 UploadService");
    });

    it("should delegate to UploadService and return result", async () => {
        const mockUpload = {
            uploadImagesInDocument: vi.fn().mockResolvedValue({
                content: "uploaded content",
                succeeded: 2,
                failed: [],
                skipped: [],
            }),
        };
        const svc = createMockRegistry({ upload: mockUpload });
        const doc = "![img1](./a.png) ![img2](./b.png)";
        const result = await uploadImagesRule.execute({
            document: doc,
            filePath: "/test.md",
            baseDirectory: "/base",
            services: svc,
        });
        expect(result.modified).toBe(true);
        expect(result.content).toBe("uploaded content");
        expect(mockUpload.uploadImagesInDocument).toHaveBeenCalledWith(
            doc,
            "/base",
            expect.objectContaining({}),
        );
    });

    it("should handle upload error gracefully", async () => {
        const mockUpload = {
            uploadImagesInDocument: vi.fn().mockRejectedValue(new Error("upload error")),
        };
        const result = await uploadImagesRule.execute({
            document: "content",
            filePath: "/test.md",
            baseDirectory: "/base",
            services: createMockRegistry({ upload: mockUpload }),
        });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("upload error");
    });
});

describe("downloadImagesRule", () => {
    it("should skip when download is disabled", async () => {
        const result = await downloadImagesRule.execute(context(), { download: false });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("未启用下载");
    });

    it("should skip when DownloadService is missing", async () => {
        const result = await downloadImagesRule.execute(context());
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("缺少 DownloadService");
    });

    it("should delegate to DownloadService and return result", async () => {
        const mockDownload = {
            downloadImages: vi.fn().mockResolvedValue({ succeeded: 3, failed: 0, skipped: 0 }),
        };
        const doc = "![img](https://example.com/img.png)";
        const result = await downloadImagesRule.execute({
            document: doc,
            filePath: "/test.md",
            baseDirectory: "/base",
            services: createMockRegistry({ download: mockDownload }),
        });
        expect(result.modified).toBe(true);
        expect(result.messages?.[0]).toContain("下载 3 个图片");
        expect(mockDownload.downloadImages).toHaveBeenCalledWith(
            doc,
            "/base",
            expect.objectContaining({}),
        );
    });

    it("should handle download error gracefully", async () => {
        const mockDownload = {
            downloadImages: vi.fn().mockRejectedValue(new Error("down err")),
        };
        const result = await downloadImagesRule.execute({
            document: "x",
            filePath: "/test.md",
            baseDirectory: "/base",
            services: createMockRegistry({ download: mockDownload }),
        });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("down err");
    });
});

describe("deleteImageRule", () => {
    it("should skip when baseDirectory is missing", async () => {
        const result = await deleteImageRule.execute(context());
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("缺少 baseDirectory");
    });

    it("should report no local images when none found", async () => {
        const doc = "No images here";
        const result = await deleteImageRule.execute({
            document: doc,
            filePath: "/test.md",
            baseDirectory: "/tmp",
            services: createMockRegistry({}),
        });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("没有本地图片需要删除");
    });
});

describe("cleanupImagesRule", () => {
    it("should skip when baseDirectory is missing", async () => {
        const result = await cleanupImagesRule.execute(context());
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("缺少 baseDirectory");
    });
});

describe("resizeImageRule", () => {
    it("should skip when resize is disabled", () => {
        const result = resizeImageRule.execute(context(), { resize: false });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("未启用尺寸调整");
    });

    it("should report no images when document has none", () => {
        const doc = "Plain text without images";
        const result = resizeImageRule.execute({ document: doc, filePath: "/test.md" });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("没有找到图片");
    });

    it("should resize markdown images with client-side scaling", () => {
        const doc = "![alt](./img.png)";
        const result = resizeImageRule.execute(
            { document: doc, filePath: "/test.md" },
            { targetWidth: 400, domains: [] },
        );
        expect(result.modified).toBe(true);
        expect(result.content).toContain('width="400"');
    });

    it("should handle selection range", () => {
        const doc = "before ![img](./a.png) after";
        const result = resizeImageRule.execute(
            { document: doc, filePath: "/test.md" },
            { targetWidth: 200, selection: { startOffset: 0, endOffset: doc.length } },
        );
        expect(result.modified).toBe(true);
        expect(result.content).toContain('width="200"');
    });

    it("should handle HTML img tags with client-side scaling", () => {
        const doc = '<img src="./img.png" alt="img" />';
        const result = resizeImageRule.execute(
            { document: doc, filePath: "/test.md" },
            { targetWidth: 300 },
        );
        expect(result.modified).toBe(true);
        expect(result.content).toContain('width="300"');
    });
});

describe("transferImagesRule", () => {
    it("should skip when transfer is disabled", async () => {
        const result = await transferImagesRule.execute(context(), { transfer: false });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("未启用转移");
    });

    it("should skip when TransferService is missing", async () => {
        const result = await transferImagesRule.execute(context());
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("缺少 TransferService");
    });

    it("should delegate to TransferService", async () => {
        const mockTransfer = {
            transferImages: vi.fn().mockResolvedValue({
                content: "transferred content",
                succeeded: 2,
                failed: 0,
                skipped: 0,
            }),
        };
        const doc = "![img](https://source.com/img.png)";
        const result = await transferImagesRule.execute({
            document: doc,
            filePath: "/test.md",
            services: createMockRegistry({ transfer: mockTransfer }),
        });
        expect(result.modified).toBe(true);
        expect(result.content).toBe("transferred content");
        expect(result.messages?.[0]).toContain("转移 2");
    });

    it("should handle transfer error gracefully", async () => {
        const mockTransfer = {
            transferImages: vi.fn().mockRejectedValue(new Error("xfer err")),
        };
        const result = await transferImagesRule.execute({
            document: "x",
            filePath: "/test.md",
            services: createMockRegistry({ transfer: mockTransfer }),
        });
        expect(result.modified).toBe(false);
        expect(result.messages?.[0]).toContain("xfer err");
    });
});
