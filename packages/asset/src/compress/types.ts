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
 * 图片压缩类型定义
 *
 * @module compress/types
 */

/**
 * 图片压缩选项
 */
export interface CompressImageOptions {
    /** 目标质量 1-100（默认 80） */
    quality?: number;
    /** 目标格式：保持原格式 or 转换（jpeg/png/webp/avif） */
    format?: "original" | "jpeg" | "png" | "webp" | "avif";
    /** 是否保留 EXIF 元数据（默认 false，去除可减小体积） */
    preserveMetadata?: boolean;
    /** 输出目录（不指定则覆盖原文件） */
    outputDir?: string;
}

/**
 * 单张图片压缩结果
 */
export interface CompressImageResult {
    /** 输入文件路径 */
    inputPath: string;
    /** 输出文件路径 */
    outputPath: string;
    /** 原始文件大小（字节） */
    originalSize: number;
    /** 压缩后文件大小（字节） */
    compressedSize: number;
    /** 压缩比（0-1，越小越好） */
    ratio: number;
    /** 输出格式 */
    format: string;
}
