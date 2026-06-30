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
 * Core Layer Markdown Parser
 *
 * @module parser
 * @description
 * 使用正则表达式解析 Markdown 中的图片和文件引用语法。
 *
 * @remarks
 * ## 功能概述
 *
 * 提供 Markdown 图片和通用文件引用语法的解析功能。
 *
 * ## 模块结构
 *
 * ### Public APIs
 * - {@link parseImages} - 解析 Markdown 中的所有图片（向后兼容）
 * - {@link parseFileRefs} - 解析所有文件引用（图片、链接、media 等）
 * - {@link parseLinks} - 解析 Markdown 链接
 * - {@link parseHtmlRefs} - 解析 HTML src/href 引用
 *
 * @see {@link FileRef} - 文件引用类型
 * @see {@link IMAGE_REGEX} - 图片正则常量
 * @see {@link FILE_REF_REGEX} - 文件引用正则常量
 */

import { IMAGE_REGEX, FILE_REF_REGEX } from "./constants/regex.js";
import { isWebSource } from "./utils.js";
import type { FileRef, FileRefType, ParsedImage } from "./types.js";

/**
 * 解析 Markdown 文本中的所有图片
 *
 * @param text - Markdown 文本
 * @returns 解析出的图片数组
 *
 * @remarks
 * 只解析图片（`![]()` 和 `<img>`）。内部委托 `parseFileRefs`。
 * 保持向后兼容。
 *
 * @public
 */
export function parseImages(text: string): ParsedImage[] {
    const refs = parseFileRefs(text, { refTypes: ["image"] });
    return refs.map((ref) => _fileRefToParsedImage(ref));
}

function _fileRefToParsedImage(ref: FileRef): ParsedImage {
    return {
        src: ref.src,
        alt: ref.text ?? "",
        title: ref.title,
        raw: ref.raw,
        syntax: ref.syntax,
    } as ParsedImage;
}

/**
 * 解析 Markdown 文本中的所有文件引用
 *
 * @param text - Markdown 文本
 * @param options - 可选。按 refType 过滤
 * @returns FileRef 数组
 *
 * @remarks
 * 综合解析以下引用类型：
 * - Markdown 图片 `![alt](url)` → refType: "image"
 * - Markdown 链接 `[text](url)` → refType: "link"
 * - HTML `<img src="...">` → refType: "image"
 * - HTML `<a href="...">` → refType: "link"
 * - HTML `<video src="...">` / `<audio src="...">` / `<source src="...">` → refType: "media"
 * - 其他 HTML 标签的 src/href → refType: "other"
 * - Bare HTTP/HTTPS URL → refType: "other"
 *
 * @public
 */
export function parseFileRefs(text: string, options?: { refTypes?: FileRefType[] }): FileRef[] {
    const markdownRefs = _parseMarkdownLinks(text);
    const htmlRefs = _parseHtmlRefs(text);

    const occupiedSrcs = new Set<string>();
    for (const ref of [...markdownRefs, ...htmlRefs]) {
        occupiedSrcs.add(ref.src);
    }

    const bareRefs = _parseBareUrls(text).filter((r) => !occupiedSrcs.has(r.src));

    const results = [...markdownRefs, ...htmlRefs, ...bareRefs];

    if (options?.refTypes && options.refTypes.length > 0) {
        return results.filter((r) => options.refTypes!.includes(r.refType));
    }

    return results;
}

/**
 * 解析 Markdown 链接语法
 * 同时处理 `![alt](url)`（图片）和 `[text](url)`（链接）
 */
function _parseMarkdownLinks(text: string): FileRef[] {
    const results: FileRef[] = [];
    const regex = new RegExp(
        FILE_REF_REGEX.MARKDOWN_LINK.source,
        FILE_REF_REGEX.MARKDOWN_LINK.flags,
    );
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        const raw = match[0];
        const fullBracket = match[1]; // `[text]` or `![alt]`
        const urlPart = match[2];

        const isImage = fullBracket.startsWith("!");
        const innerText = fullBracket.replace(/^!?\[/, "").replace(/\]$/, "");

        let src: string;
        let title: string | undefined;

        const titleMatch = IMAGE_REGEX.TITLE.exec(urlPart);
        if (titleMatch) {
            src = urlPart.slice(0, titleMatch.index).trim();
            title = titleMatch[1];
        } else {
            src = urlPart.trim();
        }

        if (isImage) {
            results.push({
                type: isWebSource(src) ? "web" : "local",
                src,
                raw,
                syntax: "md",
                refType: "image",
                text: innerText,
                title,
            });
        } else {
            results.push({
                type: isWebSource(src) ? "web" : "local",
                src,
                raw,
                syntax: "md",
                refType: "link",
                text: innerText,
                title,
            });
        }
    }

    return results;
}

/**
 * 解析 HTML 标签中的 src/href 属性
 */
function _parseHtmlRefs(text: string): FileRef[] {
    const results: FileRef[] = [];
    const regex = new RegExp(
        FILE_REF_REGEX.HTML_SRC_HREF.source,
        FILE_REF_REGEX.HTML_SRC_HREF.flags,
    );
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        const fullTag = match[0];
        if (fullTag.includes("\n")) {
            continue;
        }

        const tagName = match[1].toLowerCase();
        const tagContent = match[2];
        const attrValue = match[3];

        const refType = _tagNameToRefType(tagName);

        const altMatch = /\balt\s*=\s*["']([^"']*)["']/.exec(tagContent);
        const titleMatch = /\btitle\s*=\s*["']([^"']*)["']/.exec(tagContent);

        results.push({
            type: isWebSource(attrValue) ? "web" : "local",
            src: attrValue,
            raw: fullTag,
            syntax: "html",
            refType,
            text: altMatch?.[1],
            title: titleMatch?.[1],
        });
    }

    return results;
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
 * 解析 Bare HTTP/HTTPS URL
 */
function _parseBareUrls(text: string): FileRef[] {
    const results: FileRef[] = [];
    const regex = new RegExp(FILE_REF_REGEX.BARE_URL.source, FILE_REF_REGEX.BARE_URL.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        const url = match[0];
        results.push({
            type: "web",
            src: url,
            raw: url,
            syntax: "html",
            refType: "other",
        });
    }

    return results;
}

// ==================== 保留的图片专有解析函数（内部使用）====================

/**
 * 解析 Markdown 内联图片
 *
 * @internal
 */
export function parseImagesMdSingleline(text: string): ParsedImage[] {
    const results: ParsedImage[] = [];
    let match: RegExpExecArray | null;

    while ((match = IMAGE_REGEX.MARKDOWN.exec(text)) !== null) {
        const raw = match[0];
        const alt = match[1];
        const urlPart = match[2];

        let src: string;
        let title: string | undefined;

        const titleMatch = IMAGE_REGEX.TITLE.exec(urlPart);
        if (titleMatch) {
            src = urlPart.slice(0, titleMatch.index).trim();
            title = titleMatch[1];
        } else {
            src = urlPart.trim();
            title = undefined;
        }

        results.push({
            alt,
            src,
            title,
            raw,
            syntax: "md",
        });
    }

    return results;
}

/**
 * 从 Markdown 文本中解析单行 HTML img 标签
 *
 * @internal
 */
export function parseImagesHtmlSingleline(text: string): ParsedImage[] {
    const results: ParsedImage[] = [];
    let match: RegExpExecArray | null;

    while ((match = IMAGE_REGEX.HTML_TAG.exec(text)) !== null) {
        const fullTag = match[0];
        const tagContent = match[1];

        if (fullTag.includes("\n")) {
            continue;
        }

        const srcMatch = IMAGE_REGEX.ATTRIBUTES.SRC.exec(tagContent);
        if (!srcMatch) {
            continue;
        }

        const src = srcMatch[1];
        const altMatch = IMAGE_REGEX.ATTRIBUTES.ALT.exec(tagContent);
        const titleMatch = IMAGE_REGEX.ATTRIBUTES.TITLE.exec(tagContent);
        const widthMatch = IMAGE_REGEX.ATTRIBUTES.WIDTH.exec(tagContent);
        const heightMatch = IMAGE_REGEX.ATTRIBUTES.HEIGHT.exec(tagContent);

        const alt = altMatch?.[1] ?? "";
        const title = titleMatch?.[1];
        const width = widthMatch?.[1];
        const height = heightMatch?.[1];

        results.push({
            src,
            alt,
            title,
            width,
            height,
            raw: fullTag,
            syntax: "html",
        });
    }

    return results;
}
