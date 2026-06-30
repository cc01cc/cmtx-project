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

// ==================== 规则引擎相关 ====================
export { createRuleEngineContext } from "./rule-context.js";
export type { CreateRuleEngineContextOptions, RuleEngineContextResult } from "./rule-context.js";
export type {
    GlobalRulesConfig,
    PresetConfig,
    Rule,
    RuleConfig,
    RuleContext,
    RuleResult,
    SimplePreset,
} from "./rules/index.js";
export { createDefaultRuleEngine, createRuleEngine, RuleEngine } from "./rules/index.js";
// ==================== 类型导出 ====================
export type {
    DocumentState,
    ExtractOptions,
    ListOptions,
    MarkdownMetadata,
    QueryFilter,
} from "./types.js";
