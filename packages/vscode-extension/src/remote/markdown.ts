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

import {
    parseYamlFrontmatter,
    splitFrontmatter,
    upsertFrontmatterFields,
    type FrontmatterValue,
} from "@cmtx/core";

/**
 * 远端草稿 payload ↔ 本地 Markdown 文件双向转换（纯函数，无 vscode 依赖）。
 *
 * 约定（对齐 EW 草稿 payloadSchema，.strict）：
 * - 本地文件 = YAML frontmatter（payload 非 body 字段）+ body 正文
 * - payload.body = 正文（不含 frontmatter）；其余字段原样进 frontmatter
 */

/** payload → 本地 Markdown 文件内容 */
export function payloadToMarkdown(payload: Record<string, unknown>): string {
    const { body, ...fields } = payload;
    const bodyText = typeof body === "string" ? body : "";
    const fmFields: Record<string, FrontmatterValue> = {};
    for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) continue;
        fmFields[key] = value as FrontmatterValue;
    }
    if (Object.keys(fmFields).length === 0) return bodyText;
    return upsertFrontmatterFields(bodyText, fmFields).markdown;
}

/** 本地 Markdown 文件内容 → payload（body 为正文，frontmatter 展开为顶层字段） */
export function markdownToPayload(markdown: string): Record<string, unknown> {
    const { hasFrontmatter, data, content } = splitFrontmatter(markdown);
    const fields = hasFrontmatter ? parseYamlFrontmatter(data) : {};
    return { ...fields, body: stripTrailingBlankLines(content) };
}

/** 正文尾部空白行规范化（编辑端与推送端一致性，避免 etag 抖动） */
function stripTrailingBlankLines(text: string): string {
    return text.replace(/\n{3,}$/u, "\n\n").replace(/^\n+/u, "");
}

/** 从 payload 提取展示标题（tree view / 提示用） */
export function titleOfPayload(payload: Record<string, unknown> | undefined, fallback: string): string {
    const title = payload?.title;
    return typeof title === "string" && title.trim() !== "" ? title : fallback;
}

/** 标题 → slug 建议（D12：新建草稿缺 slug 时的预填；仅 ASCII 转换，非 ASCII 返回空串交由用户输入） */
export function suggestSlug(title: string): string {
    const ascii = title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/gu, "")
        .replace(/[^a-z0-9]+/gu, "-")
        .replace(/^-+|-+$/gu, "")
        .slice(0, 80);
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(ascii) ? ascii : "";
}
