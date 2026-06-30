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
 * Compress 模块
 *
 * @module @cmtx/asset/compress
 * @description
 * 提供图片压缩功能，支持 JPEG/PNG/WebP/AVIF 格式。
 * 基于 sharp 实现像素级压缩，sharp 为 optionalDependency。
 *
 * @remarks
 * ## 使用示例
 * ```typescript
 * import { compressFile, compressImages } from '@cmtx/asset/compress';
 *
 * // 压缩单个文件
 * const result = await compressFile('./photo.jpg', { quality: 80 });
 * console.log(`压缩比: ${result.ratio}`);
 *
 * // 批量压缩
 * const results = await compressImages(['./a.jpg', './b.png'], { format: 'webp' });
 * ```
 */

export { compressBuffer, compressFile, compressImages } from "./compress-service.js";
export type { CompressImageOptions, CompressImageResult } from "./types.js";
