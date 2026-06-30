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
 * Rule 系统
 *
 * @module rules
 * @description
 * CMTX Rule 系统，提供统一的文档处理接口。
 */

// 注意：builtInRules 不再导出，请通过字符串 ID 使用 engine.executeRule("rule-id")
// export { builtInRules } from "./built-in/index.js";
export { createDefaultRuleEngine, createRuleEngine, RuleEngine } from "./engine.js";
// 导出类型
export type {
    FrontmatterRuleConfig,
    GlobalRulesConfig,
    ImageProcessRuleConfig,
    PresetConfig,
    Rule,
    RuleConfig,
    RuleContext,
    RuleResult,
    SimplePreset,
    TextReplaceRuleConfig,
} from "./rule-types.js";
