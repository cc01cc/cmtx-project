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
 * @packageDocumentation
 *
 * @module @cmtx/template
 *
 * 模板渲染工具包
 *
 * @description
 * 提供灵活的模板渲染引擎，支持变量占位符替换。
 *
 * @remarks
 * 此包提供以下功能：
 *
 * ## 核心功能
 *
 * ### 模板渲染
 * - 支持变量占位符替换
 * - 支持可选参数配置
 *
 * @example
 * ```typescript
 * import { renderTemplate } from '@cmtx/template';
 *
 * const result = renderTemplate('Hello, {{name}}!', { name: 'World' });
 * console.log(result); // 'Hello, World!'
 * ```
 */

// ==================== 核心功能 ====================

export { renderTemplate } from "./core/index.js";

// 类型定义导出
export type { RenderTemplateOptions, TemplateContext } from "./core/index.js";

// 默认导出核心渲染函数
export { renderTemplate as default } from "./core/template-engine.js";
