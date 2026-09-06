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
 * @cmtx/asset - Markdown 资产管理
 *
 * @packageDocumentation
 * @module @cmtx/asset
 *
 * @description
 * 提供 Markdown 图片资产生命周期管理功能，包括：
 * - 从云端下载图片到本地
 * - 本地图片上传到对象存储
 * - 远程图片在存储间转移
 * - 自动替换 Markdown 中的图片引用
 * - 云存储 URL 检测（支持阿里云 OSS、腾讯云 COS、AWS S3）
 *
 * @remarks
 * ## 子模块
 *
 * ### Download 模块
 * 用于将 Markdown 中引用的远程图片下载到本地
 *
 * ```typescript
 * import { createDownloadService } from "@cmtx/asset/download";
 * ```
 *
 * ### Upload 模块
 * 用于将 Markdown 中引用的本地图片上传到对象存储
 *
 * ```typescript
 * import { executeUploadPipeline, ConfigBuilder } from "@cmtx/asset/upload";
 * ```
 *
 * ### Transfer 模块
 * 用于将 Markdown 中引用的远程图片从一个存储转移到另一个存储
 *
 * ```typescript
 * import { transferRemoteImages, TransferConfigBuilder } from "@cmtx/asset/transfer";
 * ```
 *
 * ### Transfer 模块
 * 用于将 Markdown 中引用的远程图片从一个存储转移到另一个存储
 *
 * ```typescript
 * import { TransferConfigBuilder, transferRemoteImages } from "@cmtx/asset/transfer";
 * ```
 *
 * ## 快速开始
 *
 * ```typescript
 * // 下载远程图片
 * import { createDownloadService } from "@cmtx/asset/download";
 *
 * const service = createDownloadService({
 *   options: { outputDir: './images/' }
 * });
 * const result = await service.downloadFromMarkdown("./article.md");
 *
 * // 上传本地图片
 * import { ConfigBuilder } from "@cmtx/asset/upload";
 * import { detectStorageUrl } from "@cmtx/storage";
 * ```
 */

// Delete 模块导出
export { DeleteService } from "./delete/index.js";

// Service 层导出（统一 Service 定义点）
export type {
    CompressServiceConfig,
    DownloadServiceConfig,
    SimpleDownloadResult,
    StorageDomainConfig,
    TransferResult,
    TransferServiceConfig,
    UploadResult,
    UploadServiceConfig,
} from "./services/index.js";
export {
    CompressService,
    createCompressService,
    createDownloadService,
    createTransferService,
    createUploadService,
    DownloadService,
    TransferService,
    UploadService,
} from "./services/index.js";
export type { Service } from "./services/index.js";

// Compress 模块导出
export type { CompressImageOptions, CompressImageResult } from "./compress/index.js";
export { compressBuffer, compressFile, compressImages } from "./compress/index.js";

// ==================== Config 模块导出（配置管理）====================

export type {
    AIConfig,
    AIModelConfig,
    AIProvider,
    CmtxConfig,
    CmtxPresignedUrlConfig,
    CmtxPresignedUrlDomain,
    CmtxStorageConfig,
    ConfigValidationError,
    PresetConfig,
    PresignedUrlResolvedOptions,
    ReplaceConfig,
    ValidationResult,
} from "./config/index.js";
export { IdGenerator } from "./id-generator.js";
export type {
    EncryptedIdOptions,
    EncryptedIdValidationResult,
    FF1EncryptOptions,
} from "./id-generator.js";
export {
    ConfigLoader,
    generateDefaultConfig,
    loadConfigFromFile,
    loadConfigFromString,
    resolvePresignedUrlOptions,
    validateConfig,
} from "./config/index.js";

// ==================== Link Check 模块导出（链接可访问性检测）====================

export {
    checkUrlExists,
    checkRemoteLinks,
    checkLocalLinks,
    extractLinks,
    checkLinks,
} from "./utils/link-check.js";

export type { CheckLinksOptions, CheckLinksResult, LinkCheckResult } from "./utils/link-check.js";

// ==================== Pack 模块导出（打包/解包）====================

export {
    pack,
    unpack,
    parseManifest,
    serializeManifest,
    generateManifest,
    validateBundle,
    inspectBundle,
    computeSha256,
    computeSha256FromString,
    guessMime,
    getFileSize,
} from "./pack/index.js";
export type {
    Manifest,
    ManifestEntry,
    PackOptions,
    PackResult,
    UnpackOptions,
    UnpackResult,
    ValidateOptions,
    ValidateResult,
    InspectResult,
} from "./pack/index.js";
