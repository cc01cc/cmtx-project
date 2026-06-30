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
 * @remarks
 * 主要类型包括：
 * - 图片数据类型：{@link ParsedImage}, {@link ImageMatch} 及其子类型
 * - 筛选选项和过滤模式：{@link ImageFilterOptions}, {@link ImageFilterMode}
 * - 替换相关类型：{@link ReplaceOptions}, {@link ReplaceResult}
 * - 错误处理：{@link CoreError}, {@link ErrorCode}
 *
 * @example
 * ```typescript
 * import type {
 *   ImageMatch,
 *   ImageFilterOptions,
 *   ReplaceOptions,
 *   DeleteFileOptions,
 * } from '@cmtx/core';
 *
 * const filterOptions: ImageFilterOptions = {
 *   mode: 'sourceType',
 *   value: 'local'
 * };
 *
 * const replaceOptions: ReplaceOptions[] = [
 *   { field: 'src', oldValue: './old.png', newValue: './new.png' }
 * ];
 *
 * const deleteOptions: DeleteFileOptions = {
 *   strategy: 'trash',
 *   maxRetries: 3
 * };
 * ```
 */

// ==================== 通用文件引用类型（PLAN-065 新增）====================

/**
 * 文件引用类型（语法维度，非扩展名维度）
 * @remarks
 * - `"image"`: Markdown `![]()` 或 `<img>`
 * - `"link"`: Markdown `[]()` 或 `<a href>`
 * - `"media"`: `<video>`/`<audio>`/`<source>`
 * - `"other"`: bare URL 或其他 HTML 标签的 src/href
 * @public
 * @category 文件引用
 */
export type FileRefType = "image" | "link" | "media" | "other";

/**
 * 通用文件引用
 *
 * @remarks
 * 由 `parseFileRefs` 解析 Markdown 文本产出，表示发现的一次文件引用。
 * 纯文本层，不涉及文件系统路径。
 *
 * `refType` 根据语法类型判定（而非扩展名），例如：
 * - `![alt](photo.png)` → refType: "image"
 * - `[doc](report.pdf)` → refType: "link"
 * - `<a href="doc.pdf">` → refType: "link"
 *
 * @public
 * @category 文件引用
 */
export interface FileRef {
    type: "local" | "web";
    src: string;
    raw: string;
    syntax: "md" | "html";
    refType: FileRefType;
    text?: string;
    title?: string;
}

/**
 * 文件引用筛选选项
 * @public
 * @category 文件引用
 */
export interface FileRefFilterOptions {
    mode: FileRefFilterMode;
    value: FileRefFilterValue;
}

/**
 * 文件引用筛选模式
 * @public
 * @category 文件引用
 */
export type FileRefFilterMode = "sourceType" | "hostname" | "absolutePath" | "regex" | "refType";

/**
 * 文件引用筛选值
 * @public
 * @category 文件引用
 */
export type FileRefFilterValue = string | RegExp | FileRefType | FileRefType[];

/**
 * 日志级别

/**
 * 验证结果
 *
 * @remarks
 * 通用的验证结果类型，用于表示验证操作的结果。
 * 适用于模板验证、配置验证等各种验证场景。
 *
 * @public
 * @category 核心
 */
export interface ValidationResult {
    /** 验证是否通过 */
    isValid: boolean;
    /** 错误信息列表 */
    errors: string[];
}

/**
 * 图片来源类型
 *
 * @remarks
 * 区分图片的来源，用于不同的处理逻辑。
 * - web: 来自互联网的图片（http/https URL）
 * - local: 本地文件系统中的图片
 * @public
 * @category 核心
 */
export type ImageSourceType = "web" | "local";

/**
 * 解析后的图片数据
 *
 * @remarks
 * 本包采用正则统一架构，不提供位置信息（行号、列号、偏移量）。
 *
 * syntax 字段区分图片来源：
 * - 'md'：标准 Markdown 语法 `![alt](url "title")`
 * - 'html'：HTML `<img>` 标签（单行）
 * @public
 * @category 图片
 */
export interface ParsedImage {
    alt?: string;
    src: string;
    title?: string;
    width?: string;
    height?: string;
    raw: string;
    syntax: "md" | "html";
}

/**
 * 图片匹配信息
 *
 * @remarks
 * 由 `filterImages` 解析 Markdown 文本产出，表示发现的一次图片引用。
 * 纯文本层，不涉及文件系统路径（`absPath` 由 asset 层负责）。
 *
 * 继承自 {@link FileRef}，`refType` 固定为 `"image"`。
 * 向后兼容：所有使用 `ImageMatch` 的已有代码无需修改。
 *
 * @public
 * @category 图片
 */
export interface ImageMatch extends FileRef {
    alt: string;
    width?: string;
    height?: string;
}

/**
 * 图片筛选选项
 *
 * @remarks
 * 支持通过模式值对图片进行筛选：
 * - sourceType: 按图片来源筛选（"web" 或 "local"）
 * - hostname: 按 Web 图片的主机名筛选（支持子域名匹配）
 * - absolutePath: 按本地图片的绝对路径筛选（包含路径匹配）
 * - regex: 按正则表达式筛选（用于 src 字段）
 * @public
 * @category 图片
 */
export interface ImageFilterOptions {
    mode: ImageFilterMode;
    value: ImageFilterValue;
    /** 可选的日志记录器 */
    logger?: import("./logger.js").Logger;
}
/**
 * 图片筛选模式
 *
 * @remarks
 * 支持通过模式值对图片进行筛选：
 * - sourceType: 按图片来源筛选（"web" 或 "local"）
 * - hostname: 按 Web 图片的主机名筛选（支持子域名匹配）
 * - absolutePath: 按本地图片的绝对路径筛选（包含路径匹配）
 * - regex: 按正则表达式筛选（用于 src 字段）
 * @public
 * @category 图片
 */
export type ImageFilterMode = "sourceType" | "hostname" | "absolutePath" | "regex";

/**
 * 图片筛选值
 *
 * @remarks
 * 筛选值可以是字符串或正则表达式。
 * @public
 * @category 图片
 */
export type ImageFilterValue = string | RegExp;

/**
 * 替换操作的参数
 *
 * @remarks
 * 指定如何修改图片的字段。支持多字段替换模式：
 * - field: 'src'|'raw' - 用于识别要修改的图片
 *   - 'src'：通过图片的 src 值匹配
 *   - 'raw'：通过图片的完整原始文本匹配
 * - pattern：匹配用的值（字符串或正则表达式）
 * - newSrc/newAlt/newTitle：新值，存在则表示要替换或插入
 *   - 如果只提供 newSrc，则只替换 src
 *   - 如果提供多个，则同时替换多个字段
 *   - 对于空字段，提供值则进行插入操作
 *
 * @example
 * ```typescript
 * // 多字段替换 - 通过 src 匹配，同时更新多个字段
 * {
 *   field: 'src',
 *   pattern: './local.png',
 *   newSrc: 'https://cdn.com/img.png',
 *   newAlt: '图片描述',
 *   newTitle: '图片标题'
 * }
 *
 * // 多字段替换 - 通过 raw 精确匹配
 * {
 *   field: 'raw',
 *   pattern: '![](./img.png)',
 *   newSrc: 'https://cdn.com/img.png',
 *   newAlt: '描述'
 * }
 * ```
 * @public
 * @category 图片
 */
export interface ReplaceOptions {
    field: "src" | "raw";
    pattern: string | RegExp;
    newSrc?: string;
    newAlt?: string;
    newTitle?: string;
}

/**
 * 替换结果
 *
 * @remarks
 * 记录图片替换的结果，包含替换后的文本和所有替换详情。
 * @public
 * @category 图片
 */
export interface ReplaceResult {
    /** 替换后的文本 */
    newText: string;
    /** 所有替换的详细记录 */
    replacements: ReplacementDetail[];
}

/**
 * 替换详情
 *
 * @remarks
 * 记录单个替换操作的前后文本
 * @public
 * @category 图片
 */
export interface ReplacementDetail {
    before: string;
    after: string;
}

/**
 * 错误代码枚举
 *
 * @remarks
 * 定义核心包中可能出现的所有错误类型
 * 便于程序化错误处理和国际化
 * @public
 * @category 核心
 */
export enum ErrorCode {
    /** 文件不存在 */
    FILE_NOT_FOUND = "FILE_NOT_FOUND",

    /** 权限被拒绝 */
    PERMISSION_DENIED = "PERMISSION_DENIED",

    /** 无效的路径 */
    INVALID_PATH = "INVALID_PATH",

    /** 解析失败 */
    PARSE_FAILED = "PARSE_FAILED",

    /** 操作超时 */
    TIMEOUT = "TIMEOUT",

    /** 删除失败 */
    DELETE_FAILED = "DELETE_FAILED",
}

/**
 * 核心错误类
 *
 * @remarks
 * 提供结构化的错误信息，包含错误码和详细信息
 *
 * @example
 * ```typescript
 * throw new CoreError(
 *   ErrorCode.FILE_NOT_FOUND,
 *   "Image file not found",
 *   { filePath: "/path/to/file.png" }
 * );
 * ```
 * @public
 * @category 核心
 */
export class CoreError extends Error {
    /**
     * 构造函数
     *
     * @param code - 错误代码
     * @param message - 错误消息
     * @param details - 错误详情（可选）
     */
    constructor(
        public code: ErrorCode,
        message: string,
        public details?: Record<string, unknown>,
    ) {
        super(message);
        this.name = "CoreError";

        // 支持 ES5 原型链
        Object.setPrototypeOf(this, CoreError.prototype);
    }
}

// ==================== 多组正则表达式相关类型 ====================

/**
 * 基础正则表达式规则
 *
 * @remarks
 * 定义基本的正则表达式规则，包含匹配模式和标识符。
 * 作为替换规则和查询规则的共同基类。
 * @public
 * @category 多正则
 */
export interface BaseRegexRule {
    /** 正则表达式模式 */
    pattern: string | RegExp;
    /** 规则标识符（可选，用于调试）*/
    id?: string;
    /** 执行顺序（可选，数值越小优先级越高，默认按数组顺序执行）*/
    order?: number;
}

/**
 * 多组正则表达式替换规则
 *
 * @remarks
 * 定义单个正则表达式替换规则，包含匹配模式、替换字符串和可选的执行顺序。
 * 支持字符串和 RegExp 对象作为模式，替换字符串支持捕获组引用（$1, $2 等）。
 *
 * @example
 * ```typescript
 * // 基本用法
 * { pattern: /old/g, replacement: 'new' }
 *
 * // 带 ID 的规则（便于调试）
 * { id: 'title-update', pattern: /^# .*$/m, replacement: '# New Title' }
 *
 * // 使用捕获组
 * { pattern: /(\w+) (\w+)/g, replacement: '$2, $1' }
 *
 * // 带执行顺序的规则
 * { pattern: /first/g, replacement: 'second', order: 1 }
 * { pattern: /second/g, replacement: 'third', order: 2 }
 * ```
 * @public
 * @category 多正则
 */
export interface MultiRegexRule extends BaseRegexRule {
    /** 替换字符串（支持捕获组引用 $1, $2 等）*/
    replacement: string;
}

// MultiRegexFindRule 类型别名，用于查询功能
/**
 * 多组正则表达式查询规则
 * @public
 * @category 多正则
 */
export type MultiRegexFindRule = BaseRegexRule;

/**
 * 多组正则表达式替换选项
 *
 * @remarks
 * 配置多组正则表达式替换的行为，目前只包含规则数组。
 * 后续可根据需要扩展更多选项。
 * @public
 * @category 多正则
 */
export interface MultiRegexOptions {
    /** 替换规则数组 */
    rules: MultiRegexRule[];
}

/**
 * 多组正则表达式查询选项
 *
 * @remarks
 * 配置多组正则表达式查询的行为。
 * @public
 * @category 多正则
 */
export interface MultiRegexFindOptions {
    /** 查询规则数组 */
    rules: MultiRegexFindRule[];
}

/**
 * 多组正则表达式替换结果
 *
 * @remarks
 * 记录多组正则表达式替换的执行结果，包含最终文本和统计信息。
 * @public
 * @category 多正则
 */
export interface MultiRegexResult {
    /** 替换后的文本 */
    newText: string;
    /** 总替换次数 */
    totalReplacements: number;
    /** 每个规则的应用详情 */
    ruleDetails: RuleApplyDetail[];
}

/**
 * 规则应用详情
 *
 * @remarks
 * 记录单个规则的执行情况，包括规则 ID 和应用次数。
 * @public
 * @category 多正则
 */
export interface RuleApplyDetail {
    /** 规则 ID */
    ruleId: string;
    /** 应用次数 */
    appliedCount: number;
}

/**
 * 单个匹配结果
 *
 * @remarks
 * 记录正则表达式匹配的详细信息，包括位置、内容和捕获组。
 *
 * @example
 * ```typescript
 * // 匹配 'Hello World!' with pattern /Hello (\w+)!/
 * const match: MatchResult = {
 *   matchedText: 'Hello World!',
 *   index: 0,
 *   endIndex: 12,
 *   groups: ['Hello World!', 'World'],
 *   ruleId: 'greeting',
 *   ruleOrder: 0
 * };
 * ```
 * @public
 * @category 多正则
 */
export interface MatchResult {
    /** 匹配的完整文本 */
    matchedText: string;
    /** 匹配在原文本中的起始位置 */
    index: number;
    /** 匹配在原文本中的结束位置 */
    endIndex: number;
    /** 捕获组数组（索引 0 是完整匹配，后续是各个捕获组）*/
    groups: string[];
    /** 对应规则的 ID */
    ruleId: string;
    /** 规则在执行顺序中的位置 */
    ruleOrder: number;
}

/**
 * 查询匹配结果统计信息
 *
 * @remarks
 * 按规则分组的匹配统计信息。
 * @public
 * @category 多正则
 */
export interface MatchStatistics {
    /** 该规则匹配的次数 */
    count: number;
    /** 该规则的一些匹配样本（最多 5 个）*/
    sampleMatches: string[];
    /** 该规则的执行顺序 */
    order: number;
}

/**
 * 查询匹配结果
 *
 * @remarks
 * 包含所有匹配项和按规则分组的统计信息。
 * 用于 findAllMatches 函数的返回值。
 * @public
 * @category 多正则
 */
export interface FindMatchesResult {
    /** 所有匹配结果，按在文本中出现的顺序排列 */
    matches: MatchResult[];
    /** 按规则分组的统计信息 */
    statistics: Record<string, MatchStatistics>;
    /** 原始文本 */
    originalText: string;
}

// ==================== 元数据相关类型 ====================

/**
 * Frontmatter 值类型
 * @public
 * @category 元数据
 */
export type FrontmatterValue = string | number | boolean | null | FrontmatterValue[];

/**
 * 文档条目（用于目录扫描和排序）
 *
 * @remarks
 * 由 `@cmtx/asset` 的 `scanDirectory()` 产生，供 `sortByOrder()` 消费。
 * `filePath` 是文件系统元数据字符串，不涉及 I/O 操作。
 *
 * @public
 * @category 元数据
 */
export interface DocEntry {
    /** 文件路径 */
    filePath: string;
    /** 解析后的 frontmatter 字段 */
    frontmatter: Record<string, FrontmatterValue>;
    /** 文档标题（从 frontmatter.title 或 H1 或 filename 取）*/
    title: string;
}

/**
 * 章节标题
 * @public
 * @category 元数据
 */
export interface SectionHeading {
    /** 标题等级 (1-6) */
    level: number;
    /** 标题文本 */
    text: string;
}

/**
 * 章节标题提取选项
 * @public
 * @category 元数据
 */
export interface SectionHeadingExtractOptions {
    /** 最小标题等级，默认 2 */
    minLevel?: number;
    /** 最大标题等级，默认 6 */
    maxLevel?: number;
}

/**
 * 标题转换选项
 * @public
 * @category 元数据
 */
export interface HeadingConvertOptions {
    /** Frontmatter 格式，默认 'yaml' */
    format?: "yaml";
    /** 用于提取标题的标题等级，默认 1 */
    headingLevel?: number;
}

/**
 * Frontmatter 更新选项
 * @public
 * @category 元数据
 */
export interface UpsertFrontmatterOptions {
    /** Frontmatter 格式，默认 'yaml' */
    format?: "yaml";
    /** 如果不存在 Frontmatter 是否创建，默认 true */
    createIfMissing?: boolean;
}

/**
 * Frontmatter 更新结果
 * @public
 * @category 元数据
 */
export interface FrontmatterUpdateResult {
    /** 操作是否成功 */
    success: boolean;
    /** 更新的字段 */
    updated: string[];
    /** 新增的字段 */
    added: string[];
    /** 未变化的字段 */
    unchanged: string[];
    /** 更新后的 Markdown 内容 */
    markdown: string;
}

/**
 * 偏移量替换操作
 *
 * @remarks
 * 描述一次基于偏移量的文本替换操作。
 * offset 是替换在原文本中的起始位置，length 是被替换文本的长度，
 * newText 是替换后的文本。
 *
 * @example
 * ```typescript
 * const op: ReplacementOp = { offset: 10, length: 5, newText: "world" };
 * ```
 * @public
 * @category 文档操作
 */
export interface ReplacementOp {
    /** 替换在原文本中的起始位置 */
    offset: number;
    /** 被替换文本的长度 */
    length: number;
    /** 替换后的文本 */
    newText: string;
}

// ==================== 章节编号类型 ====================

/**
 * 章节编号选项
 * @public
 * @category 章节编号
 */
export interface SectionNumbersOptions {
    /** 最小标题等级，默认 1 */
    minLevel?: number;
    /** 最大标题等级，默认 6 */
    maxLevel?: number;
    /** 起始层级，默认 1 */
    startLevel?: number;
    /** 分隔符，默认 '.' */
    separator?: string;
}

/**
 * 章节编号结果
 * @public
 * @category 章节编号
 */
export interface SectionNumbersResult {
    /** 处理后的 Markdown 内容 */
    content: string;
    /** 是否被修改 */
    modified: boolean;
    /** 处理的标题数量 */
    headingsCount: number;
}

// ==================== 图片格式化类型 ====================

/**
 * Markdown 图片格式选项
 * @public
 * @category 图片
 */
export interface FormatMarkdownImageOptions {
    /** 图片 URL */
    src: string;
    /** 替代文本 */
    alt?: string;
    /** 标题（显示在悬停时） */
    title?: string;
}

/**
 * HTML img 元素标准属性
 *
 * @remarks
 * 参考 MDN 文档：<https://developer.mozilla.org/en-US/docs/Web/HTML/Element/img>
 *
 * 支持的属性：
 * - `width` / `height`: 图片尺寸
 * - `loading`: 加载方式 ('eager' | 'lazy')
 * - `decoding`: 解码方式 ('sync' | 'async' | 'auto')
 * - `crossorigin`: CORS 设置 ('anonymous' | 'use-credentials')
 * - `referrerpolicy`: 引用策略
 *
 * 注意：`title` 是全局属性，如需使用请通过 `extraAttributes` 传入
 *
 * @public
 * @category 图片
 */
export interface HtmlImageAttributes {
    /** 图片宽度 */
    width?: string | number;
    /** 图片高度 */
    height?: string | number;
    /** 加载方式 */
    loading?: "eager" | "lazy";
    /** 解码方式 */
    decoding?: "sync" | "async" | "auto";
    /** CORS 设置 */
    crossorigin?: "anonymous" | "use-credentials";
    /** 引用策略 */
    referrerpolicy?: string;
}

/**
 * HTML 图片格式选项
 *
 * @remarks
 * 参考 MDN 文档：<https://developer.mozilla.org/en-US/docs/Web/HTML/Element/img>
 *
 * @public
 * @category 图片
 */
export interface FormatHtmlImageOptions {
    /** 图片 URL */
    src: string;
    /** 替代文本 */
    alt?: string;
    /** 标准 HTML img 属性
     *
     * @see {@link HtmlImageAttributes}
     */
    attributes?: HtmlImageAttributes;
    /** 额外属性（class, id, style, data-* 等）
     *
     * @remarks
     * 用于传入任意 HTML 属性，如：
     * - `class`, `id`: 样式和标识
     * - `style`: 内联样式
     * - `title`: 全局属性（tooltip）
     * - `data-*`: 自定义数据属性
     */
    extraAttributes?: Record<string, string>;
}
