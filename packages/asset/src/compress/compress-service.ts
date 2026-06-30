// Copyright 2026 cc01cc (zeo)
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

/**
 * 图片压缩服务
 *
 * @module compress/compress-service
 * @description
 * 基于 sharp 的图片压缩功能，支持 JPEG/PNG/WebP/AVIF 格式。
 * sharp 为 optionalDependency，缺少时动态 import 失败给出明确提示。
 *
 * @remarks
 * ## 边界条件
 * - SVG 文件跳过（文本格式，不适合像素压缩）
 * - 动画 GIF 跳过（v1 简化，sharp 处理动图需特殊配置）
 * - 压缩后 size 反增则保留原图
 * - outputDir 不存在时自动创建
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";
import type { CompressImageOptions, CompressImageResult } from "./types.js";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".bmp", ".tiff"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sharpCache: any;

async function loadSharp() {
    if (sharpCache) return sharpCache;
    try {
        const sharpModule = "sharp";
        const mod = await import(sharpModule);
        sharpCache = mod.default ?? mod;
        return sharpCache;
    } catch {
        throw new Error(
            "sharp 未安装。请运行: pnpm add sharp\n" +
                "sharp 是 optionalDependency，需要手动安装才能使用图片压缩功能。",
        );
    }
}

function isImageFile(filePath: string): boolean {
    const ext = extname(filePath).toLowerCase();
    return IMAGE_EXTENSIONS.has(ext);
}

function shouldSkip(filePath: string): string | null {
    const ext = extname(filePath).toLowerCase();
    if (ext === ".svg") return "SVG 不支持压缩";
    if (ext === ".gif") return "动画 GIF 暂不支持压缩（v1 跳过）";
    if (!isImageFile(filePath)) return `非图片文件: ${ext || "(无扩展名)"}`;
    return null;
}

function resolveOutputPath(inputPath: string, outputDir?: string): string {
    if (!outputDir) return inputPath;
    return join(resolve(outputDir), basename(inputPath));
}

function getTargetFormat(inputPath: string, formatOption: CompressImageOptions["format"]): string {
    if (!formatOption || formatOption === "original") {
        const ext = extname(inputPath).toLowerCase().replace(".", "");
        if (ext === "jpg") return "jpeg";
        return ext;
    }
    return formatOption;
}

/**
 * 压缩单个 buffer
 *
 * @param inputBuffer - 输入 buffer
 * @param options - 压缩选项
 * @param inputFormat - 输入格式（用于决定输出格式）
 * @returns 压缩后的 buffer
 */
export async function compressBuffer(
    inputBuffer: Buffer,
    options?: CompressImageOptions,
    inputFormat?: string,
): Promise<Buffer> {
    const sharp = await loadSharp();
    const quality = options?.quality ?? 80;
    const format = options?.format ?? "original";
    const preserveMetadata = options?.preserveMetadata ?? false;

    const targetFormat = format === "original" ? (inputFormat ?? "jpeg") : format;

    let pipeline = sharp(inputBuffer);

    if (!preserveMetadata) {
        pipeline = pipeline.withMetadata(false);
    }

    switch (targetFormat) {
        case "jpeg":
        case "jpg":
            pipeline = pipeline.jpeg({ quality, mozjpeg: true });
            break;
        case "png":
            pipeline = pipeline.png({ quality, compressionLevel: 9 });
            break;
        case "webp":
            pipeline = pipeline.webp({ quality });
            break;
        case "avif":
            pipeline = pipeline.avif({ quality });
            break;
        default:
            pipeline = pipeline.jpeg({ quality, mozjpeg: true });
            break;
    }

    return pipeline.toBuffer();
}

/**
 * 压缩单个文件
 *
 * @param filePath - 输入文件路径
 * @param options - 压缩选项
 * @returns 压缩结果
 */
export async function compressFile(
    filePath: string,
    options?: CompressImageOptions,
): Promise<CompressImageResult> {
    const skipReason = shouldSkip(filePath);
    if (skipReason) {
        throw new Error(skipReason);
    }

    const inputPath = resolve(filePath);
    const outputDir = options?.outputDir;
    const outputPath = resolveOutputPath(inputPath, outputDir);

    if (outputDir) {
        await mkdir(dirname(outputPath), { recursive: true });
    }

    const inputBuffer = await readFile(inputPath);
    const originalSize = inputBuffer.length;

    const ext = extname(inputPath).toLowerCase().replace(".", "");
    const inputFormat = ext === "jpg" ? "jpeg" : ext;

    const outputBuffer = await compressBuffer(inputBuffer, options, inputFormat);
    const compressedSize = outputBuffer.length;

    if (compressedSize >= originalSize) {
        if (outputPath !== inputPath) {
            await writeFile(outputPath, inputBuffer);
        }
        return {
            inputPath,
            outputPath,
            originalSize,
            compressedSize: originalSize,
            ratio: 1,
            format: inputFormat,
        };
    }

    await writeFile(outputPath, outputBuffer);

    const targetFormat = getTargetFormat(inputPath, options?.format);
    return {
        inputPath,
        outputPath,
        originalSize,
        compressedSize,
        ratio: compressedSize / originalSize,
        format: targetFormat,
    };
}

/**
 * 批量压缩图片文件
 *
 * @param filePaths - 文件路径列表
 * @param options - 压缩选项
 * @returns 压缩结果列表
 */
export async function compressImages(
    filePaths: string[],
    options?: CompressImageOptions,
): Promise<CompressImageResult[]> {
    const results: CompressImageResult[] = [];
    for (const filePath of filePaths) {
        try {
            const result = await compressFile(filePath, options);
            results.push(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.warn(`[Compress] 跳过 ${filePath}: ${message}`);
        }
    }
    return results;
}
