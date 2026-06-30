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
 * 图片与文件引用替换功能
 *
 * @module replacer
 * @description
 * 提供文本层替换 API，支持替换图片和通用文件引用。
 *
 * @remarks
 * ## 核心功能
 *
 * ### 文本层 API
 * - {@link updateImageRefs} - 替换纯文本 Markdown 内容中的图片（向后兼容）
 * - {@link replaceFileRefs} - 替换纯文本 Markdown 内容中的文件引用
 *
 * @see {@link FileRef} - 文件引用类型
 * @see {@link ReplaceOptions} - 替换选项
 * @see {@link ReplaceResult} - 替换结果
 */

import { IMAGE_REGEX, FILE_REF_REGEX } from "./constants/regex.js";
import type {
    FileRefType,
    ReplacementDetail,
    ReplacementOp,
    ReplaceOptions,
    ReplaceResult,
} from "./types.js";

/**
 * 在文本中替换文件引用
 *
 * 根据 refType 选择替换策略：
 * - "image": 输出 Markdown 图片语法 `![text](url)` 或 HTML `<img>` 标签
 * - "link": 输出 Markdown 链接语法 `[text](url)` 或 HTML `<a>` 标签
 * - "media"/"other": 尝试输出 HTML 对应标签
 *
 * @param text - Markdown 文本
 * @param operations - 替换操作数组，按顺序执行
 * @returns 替换结果
 *
 * @public
 */
export function replaceFileRefs(text: string, operations: FileRefReplaceOp[]): ReplaceResult {
    const replacements: ReplacementDetail[] = [];
    let currentText = text;

    for (const op of operations) {
        currentText = _applyFileRefReplace(currentText, op, replacements);
    }

    return {
        newText: currentText,
        replacements,
    };
}

/**
 * 文件引用替换操作
 *
 * @public
 */
export interface FileRefReplaceOp {
    /** 匹配字段：'src' | 'raw' */
    field: "src" | "raw";
    /** 匹配模式 */
    pattern: string | RegExp;
    /** 目标引用类型 */
    targetRefType: FileRefType;
    /** 新 src */
    newSrc?: string;
    /** 新文本（Markdown 的 alt/text，HTML 的 alt） */
    newText?: string;
    /** 新 title */
    newTitle?: string;
}

/**
 * 检查 src 是否匹配 filter 条件
 */
function _srcMatches(
    src: string,
    field: "src" | "raw",
    pattern: string | RegExp,
    rawText: string,
): boolean {
    if (pattern instanceof RegExp) {
        if (field === "src") return pattern.test(src);
        return pattern.test(rawText);
    }
    if (field === "src") return src.includes(pattern) || src === pattern;
    return rawText.includes(pattern) || rawText === pattern;
}

function _applyFileRefReplace(
    text: string,
    op: FileRefReplaceOp,
    replacements: ReplacementDetail[],
): string {
    const newSrc = op.newSrc;
    const newText = op.newText;
    const newTitle = op.newTitle;
    const refType = op.targetRefType;

    const mdRefRegex = new RegExp(
        FILE_REF_REGEX.MARKDOWN_LINK.source,
        FILE_REF_REGEX.MARKDOWN_LINK.flags,
    );

    let currentText = text;

    // Replace Markdown links ([text](url) and ![alt](url))
    currentText = currentText.replace(
        mdRefRegex,
        (fullMatch: string, bracket: string, urlPart: string) => {
            const isImage = bracket.startsWith("!");
            const innerText = bracket.replace(/^!?\[/, "").replace(/\]$/, "");

            let src: string;
            const titleMatch = IMAGE_REGEX.TITLE.exec(urlPart);
            if (titleMatch) {
                src = urlPart.slice(0, titleMatch.index).trim();
            } else {
                src = urlPart.trim();
            }

            const matchedField = op.field === "src" ? src : fullMatch;
            if (!_srcMatches(src, op.field, op.pattern, fullMatch)) {
                return fullMatch;
            }

            const finalNewSrc = newSrc ?? src;
            const finalNewText = newText ?? innerText;
            const finalNewTitle = newTitle ?? (titleMatch ? titleMatch[1] : undefined);

            let result: string;
            const targetType = refType;
            switch (targetType) {
                case "image":
                    result = `![${finalNewText}](${finalNewSrc}${finalNewTitle ? ` "${finalNewTitle}"` : ""})`;
                    break;
                case "link":
                    result = `[${finalNewText}](${finalNewSrc}${finalNewTitle ? ` "${finalNewTitle}"` : ""})`;
                    break;
                default:
                    result = finalNewSrc;
                    break;
            }

            replacements.push({ before: fullMatch, after: result });
            return result;
        },
    );

    // Replace HTML src/href refs
    const htmlRefRegex = new RegExp(
        FILE_REF_REGEX.HTML_SRC_HREF.source,
        FILE_REF_REGEX.HTML_SRC_HREF.flags,
    );

    currentText = currentText.replace(
        htmlRefRegex,
        (fullMatch: string, tagName: string, _attrs: string, attrValue: string) => {
            const lowerTag = tagName.toLowerCase();
            const detectedType = _tagNameToRefType(lowerTag);

            if (detectedType !== refType && refType !== "other") {
                return fullMatch;
            }

            if (!_srcMatches(attrValue, "src", op.pattern, fullMatch)) {
                return fullMatch;
            }

            const finalNewSrc = newSrc ?? attrValue;
            replacements.push({ before: attrValue, after: finalNewSrc });

            return fullMatch.replace(attrValue, finalNewSrc);
        },
    );

    return currentText;
}

function _tagNameToRefType(tagName: string): FileRefType {
    switch (tagName) {
        case "img":
            return "image";
        case "a":
            return "link";
        case "video":
        case "audio":
        case "source":
            return "media";
        default:
            return "other";
    }
}

/**
 * 创建用于替换的正则表达式
 */
function _createPatternRegexLegacy(pattern: string | RegExp): RegExp {
    if (pattern instanceof RegExp) {
        const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
        return new RegExp(pattern.source, flags);
    }
    return new RegExp(pattern.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`), "g");
}

/**
 * 检查图片是否匹配替换选项
 */
function _checkImageMatch(
    match: string,
    image: { alt: string; src: string; title: string },
    option: ReplaceOptions,
): boolean {
    const pattern = _createPatternRegexLegacy(option.pattern);

    switch (option.field) {
        case "src":
            return pattern.test(image.src);
        case "raw":
            return pattern.test(match);
        default:
            return false;
    }
}

/**
 * 判断是否为多字段模式
 */
function _isMultiFieldMode(option: ReplaceOptions): boolean {
    return (
        (option.field === "src" || option.field === "raw") &&
        (option.newSrc !== undefined ||
            option.newAlt !== undefined ||
            option.newTitle !== undefined)
    );
}

/**
 * 应用多字段替换
 */
function _applyMultiFieldReplacement(
    match: string,
    image: { alt: string; src: string; title: string },
    option: ReplaceOptions,
    replacements: ReplacementDetail[],
): string {
    let newAlt = image.alt;
    let newSrc = image.src;
    let newTitle = image.title;

    if (option.newSrc !== undefined) {
        newSrc = option.newSrc;
    }
    if (option.newAlt !== undefined) {
        newAlt = option.newAlt;
    }
    if (option.newTitle !== undefined) {
        newTitle = option.newTitle;
    }

    const newUrlPart = newTitle ? `${newSrc} "${newTitle}"` : newSrc;
    const newMarkdown = `![${newAlt}](${newUrlPart})`;
    replacements.push({ before: match, after: newMarkdown });
    return newMarkdown;
}

/**
 * 处理 Markdown 图片替换
 */
function _processMarkdownImage(
    match: string,
    alt: string,
    urlPart: string,
    option: ReplaceOptions,
    replacements: ReplacementDetail[],
): string {
    const titleMatch = IMAGE_REGEX.TITLE.exec(urlPart);
    const title = titleMatch ? titleMatch[1] : "";
    const src = titleMatch ? urlPart.slice(0, titleMatch.index).trim() : urlPart.trim();

    const isMatched = _checkImageMatch(match, { alt, src, title }, option);
    if (!isMatched) {
        return match;
    }

    return _applyMultiFieldReplacement(match, { alt, src, title }, option, replacements);
}

/**
 * 处理 HTML 图片替换
 */
function _processHtmlImage(
    match: string,
    attributes: string,
    option: ReplaceOptions,
    replacements: ReplacementDetail[],
): string {
    const srcMatch = IMAGE_REGEX.ATTRIBUTES.SRC.exec(attributes);
    const altMatch = IMAGE_REGEX.ATTRIBUTES.ALT.exec(attributes);
    const titleMatch = IMAGE_REGEX.ATTRIBUTES.TITLE.exec(attributes);

    const src = srcMatch ? srcMatch[1] : "";
    const alt = altMatch ? altMatch[1] : "";
    const title = titleMatch ? titleMatch[1] : "";

    const isMatched = _checkImageMatch(match, { alt, src, title }, option);
    if (!isMatched) {
        return match;
    }

    return _applyHtmlMultiFieldReplacement(match, { alt, src, title }, option, replacements);
}

/**
 * 提取 HTML img 标签所有属性
 */
function _extractAllHtmlAttributes(imgTag: string): Record<string, string> {
    const attributes: Record<string, string> = {};
    const attrRegex = /(\w+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'>]*)))?/g;
    let match;

    while ((match = attrRegex.exec(imgTag)) !== null) {
        const name = match[1];
        const value = match[2] ?? match[3] ?? match[4] ?? "";
        if (name && name !== "img") {
            attributes[name] = value;
        }
    }

    return attributes;
}

/**
 * 应用 HTML 多字段替换
 */
function _applyHtmlMultiFieldReplacement(
    match: string,
    _image: { alt: string; src: string; title: string },
    option: ReplaceOptions,
    replacements: ReplacementDetail[],
): string {
    const allAttributes = _extractAllHtmlAttributes(match);

    if (option.newSrc !== undefined) {
        allAttributes.src = option.newSrc;
    }
    if (option.newAlt !== undefined) {
        allAttributes.alt = option.newAlt;
    }
    if (option.newTitle !== undefined) {
        allAttributes.title = option.newTitle;
    }

    const isSelfClosing = match.trimEnd().endsWith("/>");

    let newTag = "<img";
    for (const [name, value] of Object.entries(allAttributes)) {
        if (value !== undefined && value !== "") {
            newTag += ` ${name}="${value}"`;
        }
    }
    newTag += isSelfClosing ? " />" : ">";

    replacements.push({ before: match, after: newTag });
    return newTag;
}

/**
 * 在文本中替换图片
 *
 * @param text - Markdown 文本
 * @param options - 替换选项数组
 * @returns 替换结果
 *
 * @remarks
 * 保持向后兼容。使用原有的 `IMAGE_REGEX` 匹配逻辑，不委托 `replaceFileRefs`。
 *
 * @public
 */
export function updateImageRefs(text: string, options: ReplaceOptions[]): ReplaceResult {
    const replacements: ReplacementDetail[] = [];
    let currentText = text;

    for (const option of options) {
        currentText = currentText.replaceAll(
            IMAGE_REGEX.MARKDOWN,
            (match: string, alt: string, urlPart: string) =>
                _processMarkdownImage(match, alt, urlPart, option, replacements),
        );

        currentText = currentText.replaceAll(
            IMAGE_REGEX.HTML_TAG,
            (match: string, attributes: string) =>
                _processHtmlImage(match, attributes, option, replacements),
        );
    }

    return {
        newText: currentText,
        replacements,
    };
}

/**
 * 更新 HTML img 标签的指定属性
 *
 * @internal
 */
export function updateImageAttribute(html: string, attribute: string, value: string): string {
    const supportedAttributes = ["src", "alt", "title", "width", "height"];
    if (!supportedAttributes.includes(attribute)) {
        return html;
    }

    const attrRegex = new RegExp(`\\b${attribute}\\s*=\\s*["']?([^"'>]*)["']?`, "i");

    if (attrRegex.test(html)) {
        return html.replace(attrRegex, `${attribute}="${value}"`);
    }
    return html.replace(/<img\s/i, `<img ${attribute}="${value}" `);
}

/**
 * 按偏移量从后向前应用替换操作
 *
 * @public
 * @category 文档操作
 */
export function applyReplacementOps(documentText: string, options: ReplacementOp[]): string {
    const sortedOps = [...options].sort((a, b) => b.offset - a.offset);
    let content = documentText;
    for (const op of sortedOps) {
        const before = content.slice(0, op.offset);
        const after = content.slice(op.offset + op.length);
        content = `${before}${op.newText}${after}`;
    }
    return content;
}
