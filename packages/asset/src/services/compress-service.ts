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
 * Compress Service
 *
 * @module services/compress-service
 * @description
 * 图片压缩 Service，实现 Service<T> 接口。
 * 委托给 compress/compress-service.ts 的函数执行实际压缩。
 */

import {
    compressBuffer as doCompressBuffer,
    compressFile as doCompressFile,
    compressImages as doCompressImages,
} from "../compress/compress-service.js";
import type { CompressImageOptions, CompressImageResult } from "../compress/types.js";
import type { Service } from "./service-registry.js";

/**
 * Compress Service 配置
 */
export interface CompressServiceConfig {
    options?: CompressImageOptions;
}

/**
 * Compress Service 实现
 *
 * @description
 * 图片压缩服务，委托给 compress/compress-service.ts 的函数。
 */
export class CompressService implements Service<CompressServiceConfig> {
    readonly id = "compressImage" as const;

    private config: CompressServiceConfig;

    constructor(config?: CompressServiceConfig) {
        this.config = config ?? {};
    }

    initialize(config?: CompressServiceConfig): void {
        if (config) {
            this.config = config;
        }
    }

    async compressFile(
        filePath: string,
        options?: CompressImageOptions,
    ): Promise<CompressImageResult> {
        const mergedOptions = { ...this.config.options, ...options };
        return doCompressFile(filePath, mergedOptions);
    }

    async compressImages(
        filePaths: string[],
        options?: CompressImageOptions,
    ): Promise<CompressImageResult[]> {
        const mergedOptions = { ...this.config.options, ...options };
        return doCompressImages(filePaths, mergedOptions);
    }

    async compressBuffer(inputBuffer: Buffer, options?: CompressImageOptions): Promise<Buffer> {
        const mergedOptions = { ...this.config.options, ...options };
        return doCompressBuffer(inputBuffer, mergedOptions);
    }
}

/**
 * 创建 CompressService 实例
 */
export function createCompressService(config?: CompressServiceConfig): CompressService {
    return new CompressService(config);
}
