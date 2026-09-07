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

import { createServiceRegistry, type ServiceRegistry } from "@cmtx/rule-engine/internal";
import { createCredentials } from "@cmtx/storage";
import { createAdapter } from "@cmtx/storage/adapters/factory";
import type * as vscode from "vscode";
import type { CmtxConfig, CmtxStorageConfig } from "@cmtx/asset/config";

/**
 * 创建 VS Code 扩展的服务容器（Composition Root）
 */
export function createVsCodeContainer(
    workspaceFolder: vscode.WorkspaceFolder | null,
    config: CmtxConfig | null,
): ServiceRegistry {
    const registry = createServiceRegistry();

    // 如果没有工作区或配置，返回空的容器
    if (!workspaceFolder || !config) {
        return registry;
    }

    return registry;
}

/**
 * 辅助函数：创建存储适配器（异步版本）
 * 注意：实际使用时需要在异步上下文中调用
 *
 * 凭证构造收敛到 @cmtx/storage 的唯一实现（createCredentials），不再手写字段映射：
 * 传入的 storageConfig.config 须为 ConfigLoader 已解析（含 .env）的值。
 */
export async function createStorageAdapterAsync(
    storageConfig: CmtxStorageConfig,
): Promise<import("@cmtx/storage").StorageAdapter> {
    // provider 回退顺序与 ConfigLoader.resolveStorageAdapter 对齐（provider || adapter）
    const provider = (storageConfig.provider || storageConfig.adapter) as
        | "aliyun-oss"
        | "tencent-cos";
    if (provider !== "aliyun-oss" && provider !== "tencent-cos") {
        throw new Error(`Unsupported storage adapter: ${storageConfig.adapter}`);
    }
    const credentials = createCredentials(provider, storageConfig.config || {});
    return createAdapter(credentials);
}
