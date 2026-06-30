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
 * Core Layer Image Filter Functions
 *
 * @module filter
 * @description
 * 提供文本层图片/文件引用筛选功能，支持多种过滤模式。
 *
 * @remarks
 * ## 核心功能
 *
 * ### 文本层 API
 * - {@link filterImages} - 从纯文本 Markdown 内容筛选图片（向后兼容）
 * - {@link filterFileRefs} - 从纯文本 Markdown 内容筛选文件引用
 *
 * ### 支持的筛选模式
 * - **sourceType**: 按来源筛选 ("web" 或 "local")
 * - **hostname**: 按 Web 的主机名筛选（支持子域名匹配）
 * - **absolutePath**: 按本地路径筛选（包含路径匹配）
 * - **regex**: 按正则表达式筛选（用于 src 字段）
 * - **refType**: 按引用类型筛选（"image"|"link"|"media"|"other"）
 *
 * @see {@link ImageFilterOptions} - 图片筛选选项
 * @see {@link FileRefFilterOptions} - 文件引用筛选选项
 * @see {@link parseFileRefs} - 底层解析函数
 */

import { parseFileRefs, parseImages } from "./parser.js";
import type {
    FileRef,
    FileRefFilterMode,
    FileRefFilterOptions,
    FileRefFilterValue,
    FileRefType,
    ImageFilterMode,
    ImageFilterOptions,
    ImageMatch,
    ParsedImage,
} from "./types.js";
import { isWebSource } from "./utils.js";

// ==================== 通用文件引用筛选 ====================

function _matchesSourceType(sourceType: "web" | "local", filterValue: string): boolean {
    return sourceType === filterValue;
}

function _matchesHostname(src: string, hostname: string): boolean {
    try {
        const url = new URL(src);
        return url.hostname === hostname || url.hostname.endsWith(`.${hostname}`);
    } catch {
        return false;
    }
}

function _matchesAbsolutePath(refPath: string | undefined, filterPath: string): boolean {
    if (!refPath) {
        return false;
    }
    return refPath === filterPath || refPath.includes(filterPath);
}

function _matchesRegex(src: string, pattern: RegExp): boolean {
    if (!(pattern instanceof RegExp)) {
        return false;
    }
    return pattern.test(src);
}

function _matchesRefType(refType: FileRefType, filterValue: FileRefFilterValue): boolean {
    if (filterValue === "*") {
        return true;
    }
    if (Array.isArray(filterValue)) {
        return filterValue.includes(refType);
    }
    return refType === filterValue;
}

function _shouldIncludeFileRef(
    ref: FileRef,
    mode: FileRefFilterMode | undefined,
    value: FileRefFilterValue | undefined,
): boolean {
    if (mode === undefined || value === undefined) {
        return true;
    }

    switch (mode) {
        case "sourceType":
            return _matchesSourceType(ref.type, value as string);
        case "hostname":
            return ref.type === "web" && _matchesHostname(ref.src, value as string);
        case "absolutePath":
            return ref.type === "local" && _matchesAbsolutePath(ref.src, value as string);
        case "regex":
            return _matchesRegex(ref.src, value as RegExp);
        case "refType":
            return _matchesRefType(ref.refType, value);
        default:
            return false;
    }
}

function _quickContentCheck(
    content: string,
    mode: FileRefFilterMode | undefined,
    value: FileRefFilterValue | undefined,
): boolean {
    if (mode === undefined || value === undefined) {
        return true;
    }

    switch (mode) {
        case "sourceType":
            if (value === "local") {
                return (
                    /!?\[.*?\]\([./]/.test(content) ||
                    /<[^>]+(?:src|href)\s*=\s*["']?[./]/.test(content)
                );
            } else if (value === "web") {
                return (
                    /!?\[.*?\]\(https?:\/\//.test(content) ||
                    /<[^>]+(?:src|href)\s*=\s*["']?https?:\/\//.test(content)
                );
            }
            return false;
        case "hostname":
            return content.includes(value as string);
        case "absolutePath":
            return content.includes(value as string);
        case "regex":
            return true;
        case "refType":
            return true;
        default:
            return true;
    }
}

/**
 * 在文本中筛选文件引用
 *
 * @param markdown - Markdown 文本
 * @param options - 筛选选项（可选）
 * @returns FileRef 数组
 *
 * @public
 */
export function filterFileRefs(markdown: string, options?: FileRefFilterOptions): FileRef[] {
    const { mode, value } = options || { mode: undefined, value: undefined };

    if (!_quickContentCheck(markdown, mode, value)) {
        return [];
    }

    const refs = parseFileRefs(markdown);
    return refs.filter((ref) => _shouldIncludeFileRef(ref, mode, value));
}

// ==================== 图片专有筛选（向后兼容） ====================

function _shouldIncludeImage(
    img: ParsedImage,
    mode: ImageFilterMode | undefined,
    value: string | RegExp | undefined,
): boolean {
    if (mode === undefined || value === undefined) {
        return true;
    }

    const isWeb = isWebSource(img.src);

    switch (mode) {
        case "sourceType":
            return _matchesSourceType(isWeb ? "web" : "local", value as string);
        case "hostname":
            return isWeb && _matchesHostname(img.src, value as string);
        case "absolutePath":
            return !isWeb && _matchesAbsolutePath(img.src, value as string);
        case "regex":
            return _matchesRegex(img.src, value as RegExp);
        default:
            return false;
    }
}

function _quickContentCheckLegacy(
    content: string,
    mode: ImageFilterMode | undefined,
    value: string | RegExp | undefined,
): boolean {
    if (mode === undefined || value === undefined) {
        return true;
    }

    switch (mode) {
        case "sourceType":
            if (value === "local") {
                return (
                    /!\[.*?\]\([./]/.test(content) || /<img[^>]+src\s*=\s*["']?[./]/.test(content)
                );
            } else if (value === "web") {
                return (
                    /!\[.*?\]\(https?:\/\//.test(content) ||
                    /<img[^>]+src\s*=\s*["']?https?:\/\//.test(content)
                );
            }
            return false;
        case "hostname":
            return content.includes(value as string);
        case "absolutePath":
            return content.includes(value as string);
        case "regex":
            return true;
        default:
            return true;
    }
}

function _parsedToImageMatches(
    parsedImages: ParsedImage[],
    mode: ImageFilterMode | undefined,
    value: string | RegExp | undefined,
): ImageMatch[] {
    return parsedImages
        .filter((img) => _shouldIncludeImage(img, mode, value))
        .map((img) => {
            const isWeb = isWebSource(img.src);
            return {
                type: isWeb ? ("web" as const) : ("local" as const),
                alt: img.alt || "",
                src: img.src,
                title: img.title,
                width: img.width,
                height: img.height,
                raw: img.raw,
                syntax: img.syntax,
            } as ImageMatch;
        });
}

/**
 * 在文本中筛选图片
 *
 * @param markdown - Markdown 文本
 * @param options - 图片筛选选项（可选）
 * @param logger - 可选的日志回调函数
 * @returns ImageMatch 数组
 *
 * @remarks
 * 内部调用 `parseFileRefs({refTypes: ["image"]})` 后按 `ImageMatch` 格式映射。
 * 保持向后兼容。
 *
 * @public
 */
export function filterImages(markdown: string, options?: ImageFilterOptions): ImageMatch[] {
    const { mode, value } = options || { mode: undefined, value: undefined };

    try {
        if (!_quickContentCheckLegacy(markdown, mode, value)) {
            return [];
        }
        const refs = parseFileRefs(markdown, { refTypes: ["image"] });
        const imageRefs = refs.filter((ref) => {
            if (!mode || value === undefined) return true;
            switch (mode) {
                case "sourceType":
                    return _matchesSourceType(ref.type, value as string);
                case "hostname":
                    return ref.type === "web" && _matchesHostname(ref.src, value as string);
                case "absolutePath":
                    return ref.type === "local" && _matchesAbsolutePath(ref.src, value as string);
                case "regex":
                    return _matchesRegex(ref.src, value as RegExp);
                default:
                    return false;
            }
        });

        return imageRefs.map((ref) => {
            return {
                type: ref.type,
                alt: ref.text ?? "",
                src: ref.src,
                title: ref.title,
                raw: ref.raw,
                syntax: ref.syntax,
            } as ImageMatch;
        });
    } catch (error) {
        options?.logger?.error("Failed to filter images from text", { error });
        throw error;
    }
}
