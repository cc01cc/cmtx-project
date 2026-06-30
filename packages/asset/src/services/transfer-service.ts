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
 * Transfer Service
 *
 * @module services/transfer-service
 * @description
 * 负责将 Markdown 文档中的远程图片从一个对象存储转移到另一个。
 * 组合 Download（多存储源）+ Upload（单存储目标）。
 */

import type { StorageAdapter } from "@cmtx/storage";
import type { Logger } from "@cmtx/core";
import { createTransferManager } from "../transfer/transfer-manager.js";
import type { TransferResult as TransferManagerResult } from "../transfer/types.js";
import type { StorageDomainConfig } from "./download-service.js";
import type { Service } from "./service-registry.js";

/**
 * Transfer Assets Service 配置
 */
export interface TransferServiceConfig {
    /** 源存储（多存储，domain → adapter） */
    sourceAdapters: StorageDomainConfig[];
    /** 目标存储适配器（单存储） */
    targetAdapter: StorageAdapter;
    /** 目标存储前缀 */
    targetPrefix?: string;
    /** 目标存储自定义域名 */
    targetDomain?: string;
    /** 源存储自定义域名 */
    sourceDomain?: string;
    /** 命名模板 */
    namingTemplate?: string;
    /** 并发数 */
    concurrency?: number;
    /** 是否删除源文件 */
    deleteSource?: boolean;
    /** 日志回调 */
    logger?: Logger;
}

/**
 * Transfer 调用时可选覆盖参数
 * 用于 Rule 执行时动态覆盖 Service 配置
 */
export interface TransferInvocationOptions {
    /** 源存储自定义域名 */
    sourceDomain?: string;
    /** 目标存储自定义域名 */
    targetDomain?: string;
    /** 目标存储前缀 */
    targetPrefix?: string;
    /** 命名模板 */
    namingTemplate?: string;
    /** 并发数 */
    concurrency?: number;
    /** 是否删除源文件 */
    deleteSource?: boolean;
}

/**
 * 转移结果
 */
export interface TransferResult {
    /** 处理后的 Markdown 内容 */
    content: string;
    /** 成功转移的图片数 */
    succeeded: number;
    /** 失败数 */
    failed: number;
    /** 跳过数 */
    skipped: number;
    /** 详细映射 */
    mappings: TransferManagerResult["mappings"];
    /** 错误列表 */
    errors: Array<{ url: string; error: string }>;
}

/**
 * Transfer Assets Service 实现
 *
 * @description
 * 跨存储转移：从源存储下载图片，上传到目标存储，替换 Markdown 引用。
 */
export class TransferService implements Service<TransferServiceConfig> {
    readonly id = "transfer" as const;

    private config: TransferServiceConfig;

    constructor(config: TransferServiceConfig) {
        this.config = config;
    }

    initialize(config?: TransferServiceConfig): void {
        if (config) {
            this.config = config;
        }
    }

    /**
     * 转移 Markdown 文档中的远程图片
     *
     * @param document - Markdown 文档内容
     * @param filePath - 文件路径（用于上下文）
     * @param options - 可选覆盖参数（调用时动态覆盖 Service 配置）
     * @returns 转移结果
     */
    async transferImages(
        document: string,
        filePath: string,
        options?: TransferInvocationOptions,
    ): Promise<TransferResult> {
        this.config.logger?.info("[TransferService] Starting transfer for document");

        // 合并配置：options > this.config
        const effectiveConfig = {
            sourceDomain: options?.sourceDomain ?? this.config.sourceDomain,
            targetDomain: options?.targetDomain ?? this.config.targetDomain,
            targetPrefix: options?.targetPrefix ?? this.config.targetPrefix,
            namingTemplate: options?.namingTemplate ?? this.config.namingTemplate,
            concurrency: options?.concurrency ?? this.config.concurrency,
            deleteSource: options?.deleteSource ?? this.config.deleteSource,
        };

        // 使用第一个 sourceAdapter 作为默认源
        // TODO: 支持多源 adapter 匹配（需要 TransferManager 支持）
        const sourceAdapter = this.config.sourceAdapters[0]?.adapter;
        if (!sourceAdapter) {
            return {
                content: document,
                succeeded: 0,
                failed: 0,
                skipped: 0,
                mappings: [],
                errors: [{ url: "*", error: "No source adapter configured" }],
            };
        }

        const manager = createTransferManager({
            source: {
                adapter: sourceAdapter,
                domain: effectiveConfig.sourceDomain,
            },
            target: {
                adapter: this.config.targetAdapter,
                domain: effectiveConfig.targetDomain,
                prefix: effectiveConfig.targetPrefix,
                namingTemplate: effectiveConfig.namingTemplate,
            },
            options: {
                concurrency: effectiveConfig.concurrency,
                deleteSource: effectiveConfig.deleteSource,
            },
        });

        const result = await manager.transferContent(document, filePath);

        this.config.logger?.info(
            `[TransferService] Transfer complete: ${result.succeeded} images transferred`,
        );

        return {
            content: result.newContent ?? document,
            succeeded: result.succeeded,
            failed: result.failed,
            skipped: result.skipped,
            mappings: result.mappings,
            errors: result.errors,
        };
    }

    /**
     * 转移 Markdown 文档中的远程文件引用（泛化版）
     */
    async transferRefs(
        document: string,
        filePath: string,
        options?: TransferInvocationOptions,
    ): Promise<TransferResult> {
        this.config.logger?.info("[TransferService] Starting transferRefs for document");

        const effectiveConfig = {
            sourceDomain: options?.sourceDomain ?? this.config.sourceDomain,
            targetDomain: options?.targetDomain ?? this.config.targetDomain,
            targetPrefix: options?.targetPrefix ?? this.config.targetPrefix,
            namingTemplate: options?.namingTemplate ?? this.config.namingTemplate,
            concurrency: options?.concurrency ?? this.config.concurrency,
            deleteSource: options?.deleteSource ?? this.config.deleteSource,
        };

        const sourceAdapter = this.config.sourceAdapters[0]?.adapter;
        if (!sourceAdapter) {
            return {
                content: document,
                succeeded: 0,
                failed: 0,
                skipped: 0,
                mappings: [],
                errors: [{ url: "*", error: "No source adapter configured" }],
            };
        }

        const manager = createTransferManager({
            source: {
                adapter: sourceAdapter,
                domain: effectiveConfig.sourceDomain,
            },
            target: {
                adapter: this.config.targetAdapter,
                domain: effectiveConfig.targetDomain,
                prefix: effectiveConfig.targetPrefix,
                namingTemplate: effectiveConfig.namingTemplate,
            },
            options: {
                concurrency: effectiveConfig.concurrency,
                deleteSource: effectiveConfig.deleteSource,
            },
        });

        const result = await manager.transferContent(document, filePath);

        this.config.logger?.info(
            `[TransferService] TransferRefs complete: ${result.succeeded} files transferred`,
        );

        return {
            content: result.newContent ?? document,
            succeeded: result.succeeded,
            failed: result.failed,
            skipped: result.skipped,
            mappings: result.mappings,
            errors: result.errors,
        };
    }
}

/**
 * 创建 TransferService 实例
 */
export function createTransferService(config: TransferServiceConfig): TransferService {
    return new TransferService(config);
}
