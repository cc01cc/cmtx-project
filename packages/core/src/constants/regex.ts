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
 * 正则表达式常量定义
 *
 * @module constants/regex
 * @description
 * 统一管理项目中使用的所有正则表达式常量。
 *
 * @remarks
 * ## 功能概述
 *
 * 提供项目所需的所有正则表达式常量，按功能分类管理。
 * 所有正则表达式都经过预编译和优化，确保性能和一致性。
 *
 * ## 正则表达式分类
 *
 * ### 图片相关 ({@link IMAGE_REGEX})
 * - {@link IMAGE_REGEX.MARKDOWN} - Markdown 内联图片语法
 * - {@link IMAGE_REGEX.HTML_TAG} - HTML img 标签
 * - {@link IMAGE_REGEX.TITLE} - Markdown 标题提取
 * - {@link IMAGE_REGEX.ATTRIBUTES} - HTML 属性提取
 *
 * ### 文件相关 ({@link FILE_REGEX})
 * - {@link FILE_REGEX.MARKDOWN_EXTENSIONS} - Markdown 文件扩展名
 * - {@link FILE_REGEX.IMAGE_EXTENSIONS} - 图片文件扩展名
 * - {@link FILE_REGEX.COMMON_EXTENSIONS} - 通用文件扩展名
 *
 * ### 文件引用相关 ({@link FILE_REF_REGEX})
 * - {@link FILE_REF_REGEX.MARKDOWN_LINK} - Markdown 链接语法
 * - {@link FILE_REF_REGEX.HTML_SRC_HREF} - HTML src/href 属性
 * - {@link FILE_REF_REGEX.BARE_URL} - Bare URL
 *
 * ### URL 相关 ({@link URL_REGEX})
 * - {@link URL_REGEX.WEB} - Web URL 检测
 * - {@link URL_REGEX.ABSOLUTE_PATH} - 绝对路径检测
 *
 * ### 实用工具 ({@link UTIL_REGEX})
 * - 空白字符处理相关正则表达式
 *
 * ## 使用示例
 *
 * ```typescript
 * import { IMAGE_REGEX, getRegex, testRegex } from '@cmtx/core/constants/regex';
 *
 * // 使用预定义的正则表达式
 * const markdownImages = text.match(IMAGE_REGEX.MARKDOWN);
 *
 * // 获取新的正则表达式实例
 * const regexInstance = getRegex(IMAGE_REGEX.HTML_TAG);
 *
 * // 测试字符串匹配
 * const isMatch = testRegex(text, IMAGE_REGEX.MARKDOWN);
 * ```
 *
 * @see {@link getRegex} - 获取正则表达式实例
 * @see {@link testRegex} - 测试字符串匹配
 * @see {@link matchRegex} - 提取匹配内容
 */

/**
 * 图片相关正则表达式
 * @public
 */
export const IMAGE_REGEX = {
    /**
     * Markdown 内联图片语法
     * 匹配：![alt](url "title")
     *
     * @remarks
     * 注意：`[^\]]*` 会匹配换行符，因此支持多行 alt 文本。
     * 如果需要单行匹配，可修改为 `[^\]\n\r]*`
     */
    MARKDOWN: /!\[([^\]]*)\]\(([^)]+)\)/g,

    /**
     * HTML img 标签（单行）
     * 匹配：<img src="..." alt="..." title="...">
     */
    HTML_TAG: /<img\s+([^>]*)\/?\s*>/gi,

    /**
     * Markdown 标题提取
     * 从 URL 部分提取标题："title" 或 'title'
     */
    TITLE: /["']([^"']*?)["']\s*$/,

    /**
     * HTML 属性提取正则表达式
     */
    ATTRIBUTES: {
        /**
         * src 属性提取
         * 支持：src="value" 或 src='value' 或 src=value
         */
        SRC: /\bsrc\s*=\s*["']?([^"'\s>]+)["']?/,

        /**
         * alt 属性提取
         * 支持：alt="value" 或 alt='value'
         */
        ALT: /\balt\s*=\s*["']([^"']*)["']/,

        /**
         * title 属性提取
         * 支持：title="value" 或 title='value'
         */
        TITLE: /\btitle\s*=\s*["']([^"']*)["']/,

        /**
         * width 属性提取
         * 支持：width="value" 或 width='value' 或 width=value
         */
        WIDTH: /\bwidth\s*=\s*["']?([^"'\s>]+)["']?/,

        /**
         * height 属性提取
         * 支持：height="value" 或 height='value' 或 height=value
         */
        HEIGHT: /\bheight\s*=\s*["']?([^"'\s>]+)["']?/,
    },
} as const;

/**
 * 文件相关正则表达式
 * @public
 */
export const FILE_REGEX = {
    /**
     * Markdown 文件扩展名
     */
    MARKDOWN_EXTENSIONS: /\.(?:md|markdown)$/i,

    /**
     * 图片文件扩展名
     */
    IMAGE_EXTENSIONS: /\.(?:jpg|jpeg|png|gif|bmp|svg|webp|ico)$/i,

    /**
     * 通用文件扩展名（非图片常见文件）
     */
    COMMON_EXTENSIONS:
        /\.(?:pdf|zip|tar|gz|rar|7z|doc|docx|xls|xlsx|ppt|pptx|mp3|mp4|mov|avi|json|xml|csv)$/i,
} as const;

/**
 * 文件引用正则表达式（PLAN-065 新增）
 *
 * @remarks
 * 用于从 Markdown/HTML/纯文本中提取各种文件引用，
 * 不限于图片。包含 Markdown 链接、HTML src/href 属性、bare URL。
 * @public
 */
export const FILE_REF_REGEX = {
    /**
     * Markdown 链接语法
     * 匹配：`[text](url)` 或 `![alt](url)`
     * 捕获组 1: text/alt, 捕获组 2: url
     */
    MARKDOWN_LINK: /(\[(?:[^\]]*)\]|!\[(?:[^\]]*)\])\(([^)]+)\)/g,

    /**
     * HTML 标签中的 src 或 href 属性
     * 匹配：`<a href="...">` `<img src="...">` `<video src="...">` 等
     * 捕获组 1: 标签内容, 捕获组 2: 属性值
     */
    HTML_SRC_HREF: /<([a-zA-Z]+)\s+([^>]*?(?:src|href)=["']([^"']+)["'][^>]*)>/gi,

    /**
     * Bare HTTP/HTTPS URL（不在 Markdown 或 HTML 语法内）
     */
    BARE_URL: /https?:\/\/[^\s)>\]`"]+/g,
} as const;

/**
 * URL 相关正则表达式
 * @public
 */
export const URL_REGEX = {
    /**
     * Web URL 检测
     * 匹配 http:// 或 https:// 开头的 URL
     */
    WEB: /^https?:\/\//i,

    /**
     * 绝对路径检测（Unix/Windows）
     */
    ABSOLUTE_PATH: /^(?:[/\\]|[a-zA-Z]:\\|\w:[/\\])/,

    /**
     * 查询参数分割
     */
    QUERY_PARAMS: /\?.*$/,

    /**
     * Fragment 分割
     */
    FRAGMENT: /#.*$/,
} as const;

/**
 * Frontmatter 和标题相关正则表达式
 * @public
 */
export const METADATA_REGEX = {
    /**
     * Frontmatter 边界
     * 匹配 --- 开始和结束
     */
    FRONTMATTER_BOUNDARY: /^---\s*$/m,

    /**
     * 一级标题
     * 匹配 # 标题文本
     */
    HEADING_LEVEL_1: /^#\s+(.+)$/m,

    /**
     * 所有标题级别
     * 匹配 #+ 标题文本
     */
    ALL_HEADINGS: /^(#{1,6})\s+(.+)$/gm,
} as const;

/**
 * 实用工具正则表达式
 * @public
 */
export const UTIL_REGEX = {
    /**
     * 空白字符（包括 Unicode 空白）
     */
    WHITESPACE: /\s+/g,

    /**
     * 行首空白
     */
    LEADING_WHITESPACE: /^\s+/,

    /**
     * 行尾空白
     */
    TRAILING_WHITESPACE: /\s+$/,

    /**
     * 连续空白字符
     */
    MULTIPLE_SPACES: /\s{2,}/g,
} as const;

// 导出所有正则表达式的联合类型
/**
 * 正则表达式常量联合类型
 * @public
 */
export type RegexConstants = typeof IMAGE_REGEX &
    typeof FILE_REGEX &
    typeof URL_REGEX &
    typeof UTIL_REGEX &
    typeof FILE_REF_REGEX;

/**
 * 获取预编译的正则表达式实例
 *
 * @param regex - 正则表达式常量
 * @returns 新的 RegExp 实例
 *
 * @example
 * ```typescript
 * const markdownRegex = getRegex(IMAGE_REGEX.MARKDOWN);
 * const matches = text.match(markdownRegex);
 * ```
 * @public
 */
export function getRegex(regex: RegExp): RegExp {
    return new RegExp(regex.source, regex.flags);
}

/**
 * 检查字符串是否匹配指定正则表达式
 *
 * @param text - 要检查的文本
 * @param regex - 正则表达式
 * @returns 是否匹配
 * @public
 */
export function testRegex(text: string, regex: RegExp): boolean {
    return regex.test(text);
}

/**
 * 从字符串中提取匹配内容
 *
 * @param text - 源文本
 * @param regex - 正则表达式
 * @returns 匹配结果数组或 null
 * @public
 */
export function matchRegex(text: string, regex: RegExp): RegExpMatchArray | null {
    return regex.exec(text);
}
