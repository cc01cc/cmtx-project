/**
 * compressImageRule 单元测试
 *
 * 测试 compress-image rule 的执行逻辑。
 */

import { describe, it, expect, vi } from "vitest";
import type { CompressImageResult } from "@cmtx/asset/compress";
import { compressImageRule } from "../src/rules/built-in/image-rules.js";
import type { RuleContext } from "../src/rules/rule-types.js";
import { createServiceRegistry } from "../src/rules/services/service-registry-impl.js";

function createContext(document: string): RuleContext {
    return {
        document,
        filePath: "/test/article.md",
        baseDirectory: "/test",
        services: createServiceRegistry(),
    };
}

function createMockCompressService(results: CompressImageResult[]) {
    return {
        id: "compressImage" as const,
        compressImages: vi.fn().mockResolvedValue(results),
        compressFile: vi.fn(),
        compressBuffer: vi.fn(),
    };
}

describe("compressImageRule", () => {
    it("should have correct id and name", () => {
        expect(compressImageRule.id).toBe("compress-image");
        expect(compressImageRule.name).toBe("压缩图片");
    });

    it("should skip when enabled is false", async () => {
        const ctx = createContext("![img](./photo.jpg)");
        const result = await compressImageRule.execute(ctx, { enabled: false });
        expect(result.modified).toBe(false);
        expect(result.messages).toContain("未启用压缩");
    });

    it("should skip when CompressService is missing", async () => {
        const ctx = createContext("![img](./photo.jpg)");
        const result = await compressImageRule.execute(ctx);
        expect(result.modified).toBe(false);
        expect(result.messages).toContain("缺少 CompressService，跳过压缩");
    });

    it("should skip when no local images", async () => {
        const ctx = createContext("![img](https://example.com/photo.jpg)");
        const mockService = createMockCompressService([]);
        ctx.services.register(mockService as never);

        const result = await compressImageRule.execute(ctx);
        expect(result.modified).toBe(false);
        expect(result.messages).toContain("没有本地图片需要压缩");
    });

    it("should compress local images and return success", async () => {
        const ctx = createContext("![photo](./images/photo.jpg)\n\n![logo](./images/logo.png)");
        const mockResults: CompressImageResult[] = [
            {
                inputPath: "/test/images/photo.jpg",
                outputPath: "/test/images/photo.jpg",
                originalSize: 1000,
                compressedSize: 600,
                ratio: 0.6,
                format: "jpeg",
            },
            {
                inputPath: "/test/images/logo.png",
                outputPath: "/test/images/logo.png",
                originalSize: 800,
                compressedSize: 500,
                ratio: 0.625,
                format: "png",
            },
        ];
        const mockService = createMockCompressService(mockResults);
        ctx.services.register(mockService as never);

        const result = await compressImageRule.execute(ctx, { quality: 70 });
        expect(result.modified).toBe(true);
        expect(result.messages).toBeDefined();
        expect(result.messages!.some((m) => m.includes("压缩"))).toBe(true);
        expect(mockService.compressImages).toHaveBeenCalledWith(
            expect.arrayContaining([expect.stringContaining("photo.jpg")]),
            expect.objectContaining({ quality: 70 }),
        );
    });

    it("should handle compression errors gracefully", async () => {
        const ctx = createContext("![photo](./photo.jpg)");
        const mockService = {
            id: "compressImage" as const,
            compressImages: vi.fn().mockRejectedValue(new Error("sharp 崩溃")),
            compressFile: vi.fn(),
            compressBuffer: vi.fn(),
        };
        ctx.services.register(mockService as never);

        const result = await compressImageRule.execute(ctx);
        expect(result.modified).toBe(false);
        expect(result.messages).toBeDefined();
        expect(result.messages![0]).toContain("压缩失败");
    });

    it("should report when all images are already compressed", async () => {
        const ctx = createContext("![photo](./photo.jpg)");
        const mockResults: CompressImageResult[] = [
            {
                inputPath: "/test/photo.jpg",
                outputPath: "/test/photo.jpg",
                originalSize: 1000,
                compressedSize: 1000,
                ratio: 1,
                format: "jpeg",
            },
        ];
        const mockService = createMockCompressService(mockResults);
        ctx.services.register(mockService as never);

        const result = await compressImageRule.execute(ctx);
        expect(result.modified).toBe(false);
    });
});
