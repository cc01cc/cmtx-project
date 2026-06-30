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
 * Rule 引擎上下文工厂
 *
 * @module rule-context
 * @description
 * 提供统一的 Rule 引擎上下文创建函数，封装引擎创建、服务注册、上下文构建的标准流程。
 * 适用于 CLI 和 VS Code 等应用层，消除重复的引擎设置逻辑。
 *
 * @example
 * ```typescript
 * // 基础用法（无存储服务）
 * const { engine, registry } = createRuleEngineContext();
 *
 * // 带上传服务
 * const { engine, registry } = createRuleEngineContext({
 *   upload: { adapter: myAdapter, prefix: "images/" },
 * });
 *
 * // 带多存储下载服务
 * const { engine, registry } = createRuleEngineContext({
 *   download: {
 *     sourceAdapters: [
 *       { domain: "private.example.com", adapter: ossAdapter },
 *     ],
 *   },
 * });
 * ```
 */

import type { StorageAdapter } from "@cmtx/storage";
import {
    createCompressService,
    createDownloadService,
    createTransferService,
    createUploadService,
} from "@cmtx/asset";
import type {
    CompressServiceConfig,
    DownloadServiceConfig,
    StorageDomainConfig,
    TransferServiceConfig,
    UploadServiceConfig,
} from "@cmtx/asset";
import { createDefaultRuleEngine } from "./rules/index.js";
import type { RuleEngine } from "./rules/index.js";

// ServiceRegistry 和 createServiceRegistry 已从公共入口移除
// 内部消费者从相对路径导入
import { createServiceRegistry } from "./rules/services/service-registry-impl.js";
import type { ServiceRegistry } from "./rules/service-registry.js";

/**
 * Rule 引擎上下文创建选项
 */
export interface CreateRuleEngineContextOptions {
    // ========== 新 Service 配置 ==========

    /** 上传服务配置（单存储目标） */
    upload?: UploadServiceConfig;
    /** 下载服务配置（多存储源） */
    download?: DownloadServiceConfig;
    /** 转移服务配置（源 → 目标） */
    transfer?: TransferServiceConfig;
    /** 压缩服务配置 */
    compressImage?: CompressServiceConfig;

    // ========== 向后兼容（deprecated） ==========

    /**
     * @deprecated 使用 upload.adapter 替代。
     * 将在下一个 minor 版本 (0.6.0) 中移除。
     */
    assetAdapter?: StorageAdapter;
    /**
     * @deprecated 使用 upload.prefix 替代。
     * 将在下一个 minor 版本 (0.6.0) 中移除。
     */
    assetPrefix?: string;
    /**
     * @deprecated 使用 upload.namingTemplate 替代。
     * 将在下一个 minor 版本 (0.6.0) 中移除。
     */
    assetNamingTemplate?: string;
}

/**
 * Rule 引擎上下文创建结果
 */
export interface RuleEngineContextResult {
    /** Rule 引擎实例（已注册内置规则） */
    engine: RuleEngine;
    /** 服务注册表 */
    registry: ServiceRegistry;
}

/**
 * 创建 Rule 引擎上下文
 *
 * 封装创建引擎 + 条件注册服务的核心流程。
 * 适用于 CLI 和 VS Code 等应用层。
 *
 * @param options - 创建选项
 * @returns 引擎实例和服务注册表
 */
export function createRuleEngineContext(
    options?: CreateRuleEngineContextOptions,
): RuleEngineContextResult {
    const engine = createDefaultRuleEngine();
    const registry = createServiceRegistry();

    // 注册 UploadService
    if (options?.upload) {
        registry.register(createUploadService(options.upload));
    } else if (options?.assetAdapter) {
        // 向后兼容：从旧选项创建 UploadService
        registry.register(
            createUploadService({
                adapter: options.assetAdapter,
                prefix: options.assetPrefix,
                namingTemplate: options.assetNamingTemplate,
            }),
        );
    }

    // 注册 DownloadAssetsService
    if (options?.download) {
        registry.register(createDownloadService(options.download));
    } else if (options?.assetAdapter) {
        // 向后兼容：使用同一个 adapter 作为下载源
        registry.register(
            createDownloadService({
                sourceAdapters: [{ domain: "*", adapter: options.assetAdapter }],
                namingTemplate: options.assetNamingTemplate,
            }),
        );
    }

    // 注册 TransferAssetsService
    if (options?.transfer) {
        registry.register(createTransferService(options.transfer));
    }

    // 注册 CompressService
    if (options?.compressImage) {
        registry.register(createCompressService(options.compressImage));
    }

    return { engine, registry };
}
