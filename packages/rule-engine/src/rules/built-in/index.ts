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
 * 内置 Rules
 *
 * @module built-in
 * @description
 * 导出所有内置 Rules。
 */

import { autocorrectRule } from "./autocorrect-rule.js";
import { directoryCreateRule } from "./directory-create-rule.js";
import { fileCopyRule } from "./file-copy-rule.js";
import { fmValidateRule } from "./fm-validate-rule.js";
import { frontmatterMapRule } from "./frontmatter-map-rule.js";
import { frontmatterSlugRule } from "./frontmatter-slug.js";
import { imageRules } from "./image-rules.js";
import { metadataRules } from "./metadata-rules.js";
import { sectionRules } from "./section-rules.js";
import { textRules } from "./text-rules.js";

/**
 * 所有内置 Rules
 *
 * @internal
 */
export const builtInRules = [
    ...textRules,
    ...imageRules,
    ...metadataRules,
    ...sectionRules,
    autocorrectRule,
    directoryCreateRule,
    fileCopyRule,
    fmValidateRule,
    frontmatterMapRule,
    frontmatterSlugRule,
];

// 注意：单独的 Rule 常量不再导出，请通过字符串 ID 使用 engine.executeRule("rule-id")
