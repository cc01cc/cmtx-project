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
 * Asset Service 服务注册表类型定义
 *
 * @module service-registry
 * @description
 * 提供服务基础接口，用于 Service 模式。
 */

/**
 * 服务基础接口
 * 所有服务必须实现此接口
 */
export interface Service<TConfig = unknown> {
    /** 服务唯一标识 */
    readonly id: string;

    /** 初始化（可选） */
    initialize?(config: TConfig): void | Promise<void>;

    /** 销毁（可选） */
    dispose?(): void | Promise<void>;
}
