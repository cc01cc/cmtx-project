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

import { splitFrontmatter, parseYamlFrontmatter } from "@cmtx/core";
import type { Rule, RuleContext, RuleResult } from "../rule-types.js";

interface FmValidateConfig {
    key: string;
    pattern?: string;
    required?: boolean;
}

export const fmValidateRule: Rule = {
    id: "fm-validate",
    name: "Front Matter 字段校验",
    description: "校验 front matter 字段格式，不修改文档内容",

    execute(context: RuleContext, config?: FmValidateConfig): RuleResult {
        if (!config?.key) {
            return {
                content: context.document,
                modified: false,
                messages: ["fm-validate: missing 'key' config"],
            };
        }

        const parsed = splitFrontmatter(context.document);
        const fm = parsed.hasFrontmatter ? parseYamlFrontmatter(parsed.data) : {};
        const fieldValue = fm?.[config.key];
        const required = config.required !== false;

        if (fieldValue === undefined || fieldValue === null) {
            if (!required) {
                return {
                    content: context.document,
                    modified: false,
                    messages: [`fm-validate: '${config.key}' missing (optional, skipped)`],
                };
            }
            throw new Error(
                `fm-validate: required field '${config.key}' is missing in front matter`,
            );
        }

        const strValue = String(fieldValue).trim();
        if (config.pattern) {
            const regex = new RegExp(config.pattern);
            if (!regex.test(strValue)) {
                throw new Error(
                    `fm-validate: '${config.key}' value '${strValue}' does not match pattern '${config.pattern}'`,
                );
            }
        }

        return {
            content: context.document,
            modified: false,
            messages: [`fm-validate: '${config.key}' OK`],
        };
    },
};
