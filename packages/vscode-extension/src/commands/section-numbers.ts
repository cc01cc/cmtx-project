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
 * 章节编号命令模块
 *
 * @module section-numbers
 * @description
 * 提供 VS Code 命令实现，用于添加、更新和移除 Markdown 文档的章节编号。
 *
 * @remarks
 * ## 参考
 *
 * 本模块的实现参考了 Markdown All in One 扩展的设计：
 * - 仓库：https://github.com/yzhang-gh/vscode-markdown
 * - 版本：v3.6.3
 * - License: MIT License
 */

export {
    addSectionNumbersRuleCommand as addSectionNumbersCommand,
    removeSectionNumbersRuleCommand as removeSectionNumbersCommand,
} from "./rules/index.js";
