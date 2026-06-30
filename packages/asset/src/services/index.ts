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
 * Service 层模块导出
 *
 * @module services
 * @description
 * 提供 @cmtx/asset 的 Service 层 API：
 * - Service<TConfig> 接口（唯一定义点）
 * - UploadService — 单存储上传（uploadImagesInDocument + uploadRefsInDocument）
 * - DownloadService — 多存储下载（downloadImages + downloadRefs）
 * - TransferService — 跨存储转移（transferImages + transferRefs）
 * - CompressService — 图片压缩（compressImages + compressFile + compressBuffer）
 */

// Service 基础接口
export type { Service } from "./service-registry.js";

// UploadService
export type {
    UploadInvocationOptions,
    UploadResult,
    UploadServiceConfig,
} from "./upload-service.js";
export { UploadService, createUploadService } from "./upload-service.js";

// DownloadService
export type {
    DownloadInvocationOptions,
    DownloadServiceConfig,
    SimpleDownloadResult,
    StorageDomainConfig,
} from "./download-service.js";
export { DownloadService, createDownloadService } from "./download-service.js";

// TransferService
export type {
    TransferInvocationOptions,
    TransferResult,
    TransferServiceConfig,
} from "./transfer-service.js";
export { TransferService, createTransferService } from "./transfer-service.js";

// CompressService
export type { CompressServiceConfig } from "./compress-service.js";
export { CompressService, createCompressService } from "./compress-service.js";
