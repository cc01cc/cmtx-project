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
 * FileService 模块导出
 *
 * @module file
 * @description
 * 提供文件操作服务，包括：
 * - 图片筛选（从 core 迁移）
 * - 图片替换（从 core 迁移）
 * - 图片删除（从 core 迁移）
 * - 通用文件操作
 *
 * @example
 * ```typescript
 * import { FileService, createFileService } from '@cmtx/asset/file';
 *
 * const service = createFileService();
 *
 * // 从文件筛选图片
 * const images = await service.filterImagesFromFile('/path/to/file.md');
 *
 * // 替换文件中的图片
 * const result = await service.replaceImagesInFile('/path/to/file.md', [
 *   { field: 'src', pattern: './old.png', newSrc: './new.png' }
 * ]);
 *
 * // 删除本地图片
 * const deleteResult = await service.deleteLocalImage('/path/to/image.png', {
 *   strategy: 'trash'
 * });
 * ```
 */

export { createFileService, FileService } from "./file-service.js";
export { type FileAccessor, FsFileAccessor } from "./file-accessor.js";
export type { AnalyzeOptions, DirectoryAnalysis, ImageEntry, LocalImageEntry } from "./types.js";
