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
 * @module @cmtx/template/builder
 *
 * 模板 Builder 模式实现
 *
 * @description
 * 提供流式 API 构建模板的 Builder 模式实现。
 *
 * @remarks
 * 此模块导出 `BaseTemplateBuilder` 类，支持：
 * - 链式调用构建模板
 * - 灵活的配置选项
 * - 模板验证和编译
 *
 * @example
 * 使用 Builder 模式
 * ```typescript
 * import { BaseTemplateBuilder } from '@cmtx/template/builder';
 *
 * const template = new BaseTemplateBuilder()
 *     .setTemplate('Hello, {{name}}!')
 *     .setVariable('name', 'World')
 *     .build();
 *
 * const result = template.render();
 * console.log(result); // 'Hello, World!'
 * ```
 */

export { BaseTemplateBuilder } from "./base-builder.js";
