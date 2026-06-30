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
 * @cmtx/asset/transfer - Markdown 远程图片转移
 *
 * @packageDocumentation
 * @module @cmtx/asset/transfer
 *
 * @description
 * 提供将 Markdown 中引用的远程图片从一个对象存储转移到另一个的功能。
 *
 * @remarks
 * ## 核心功能
 *
 * ### 图片转移
 * - 扫描 Markdown 文件中的远程图片引用
 * - 识别属于源存储的 URL
 * - 下载并上传到目标存储
 * - 自动替换 Markdown 中的图片引用
 *
 * ### 并发控制
 * - 支持并发传输控制
 * - 进度跟踪和回调
 * - 错误处理和重试
 *
 * ### 临时文件管理
 * - 自动创建和清理临时文件
 * - 磁盘空间检查
 * - 异常时自动清理
 *
 * ## 快速开始
 *
 * ```typescript
 * import { transferRemoteImages, TransferConfigBuilder } from "@cmtx/asset/transfer";
 * import { AliyunOSSAdapter } from "@cmtx/storage/adapters/ali-oss";
 * import OSS from "ali-oss";
 *
 * // 1. 配置源存储适配器
 * const sourceAdapter = new AliyunOSSAdapter(
 *   new OSS({
 *     region: "oss-cn-hangzhou",
 *     accessKeyId: "source-key",
 *     accessKeySecret: "source-secret",
 *     bucket: "source-bucket"
 *   })
 * );
 *
 * // 2. 配置目标存储适配器
 * const targetAdapter = new AliyunOSSAdapter(
 *   new OSS({
 *     region: "oss-cn-beijing",
 *     accessKeyId: "target-key",
 *     accessKeySecret: "target-secret",
 *     bucket: "target-bucket"
 *   })
 * );
 *
 * // 3. 构建传输配置
 * const config = new TransferConfigBuilder()
 *   .source(sourceAdapter, {
 *     domain: "https://private.example.com"
 *   })
 *   .target(targetAdapter, {
 *     domain: "https://cdn.example.com",
 *     prefix: "images/"
 *   })
 *   .options({
 *     concurrency: 5,
 *     onProgress: (progress) => {
 *       console.log(`${progress.current}/${progress.total}: ${progress.fileName}`);
 *     }
 *   })
 *   .build();
 *
 * // 4. 执行传输
 * const result = await transferRemoteImages("/path/to/article.md", config);
 *
 * console.log(`Transferred ${result.success} images`);
 * console.log(`Failed: ${result.failed}`);
 * console.log(`Skipped: ${result.skipped}`);
 * ```
 *
 * @see {@link transferRemoteImages} - 主要传输函数
 * @see {@link TransferConfigBuilder} - 配置构建器
 * @see {@link @cmtx/storage} - 存储适配器（独立包）
 */

// 核心功能
export { createTransferManager, transferRemoteImages } from "./transfer-manager.js";
// 类型定义
export type { InternalTransferConfig, TransferConfig } from "./types.js";
// 配置构建器
export { TransferConfigBuilder } from "./types.js";
// URL 解析器
export { createUrlParser } from "../utils/url-parser.js";
