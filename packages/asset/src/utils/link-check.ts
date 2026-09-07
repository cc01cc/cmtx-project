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
 * 链接可访问性检测
 *
 * @module utils/link-check
 * @description
 * 检测远程 HTTP 链接的可访问性，以及本地文件路径的存在性。
 * 支持从文本中提取链接并批量检测。
 *
 * @remarks
 * ## 功能
 * - 使用 HTTP HEAD 请求检测远程链接可达性（高效，不下载响应体）
 * - HEAD 不支持时自动降级为 GET + Range: bytes=0-0
 * - 支持超时控制、自定义请求头、重定向策略
 * - 支持批量检测，带并发控制
 * - 支持从 Markdown/HTML/纯文本中提取链接并检测
 * - 支持本地文件路径的存在性检查
 *
 * ## 使用场景
 * - 发布前校验 Markdown 中引用的远程 URL 是否有效
 * - 验证 Markdown 中本地图片路径是否指向真实文件
 * - 图片上传/转移后确认新 URL 可访问
 * - 批量死链检测
 */

import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import pLimit from "p-limit";
import { isWebSource } from "@cmtx/core";
import { slug } from "github-slugger";

// ==================== 类型定义 ====================

/**
 * 单 URL 检测选项
 *
 * @public
 */
export interface CheckUrlExistsOptions {
    /** 请求超时（毫秒），默认 5000 */
    timeout?: number;
    /** 自定义请求头 */
    headers?: Record<string, string>;
    /** 是否跟随重定向，默认 true */
    followRedirects?: boolean;
    /** 自定义 fetch 函数（用于测试或特殊环境） */
    fetch?: typeof globalThis.fetch;
}

/**
 * 单 URL 检测结果
 *
 * @public
 */
export interface UrlExistsResult {
    /** URL 是否可访问 */
    exists: boolean;
    /** HTTP 状态码（网络错误时为 undefined） */
    statusCode?: number;
    /** 错误信息（网络错误时），包含完整 cause 链（如 `fetch failed: connect ECONNREFUSED 1.2.3.4:443`） */
    error?: string;
    /** 末次响应的响应头（仅当收到 HTTP 响应时存在；网络错误/重定向超限抛错时无值） */
    responseHeaders?: Record<string, string>;
    /** 是否发生了重定向（`redirect: "follow"` 模式下由 fetch 报告） */
    redirected?: boolean;
    /** 重定向后的最终 URL（未重定向时与请求 URL 相同） */
    finalUrl?: string;
}

/**
 * 远程链接批量检测选项
 *
 * @public
 */
export interface CheckRemoteLinksOptions extends CheckUrlExistsOptions {
    /** 并发数，默认 5 */
    concurrency?: number;
    /** 单个 URL 检测失败时是否继续，默认 true */
    continueOnError?: boolean;
}

/**
 * 远程链接检测结果
 *
 * @public
 */
export interface RemoteCheckResult {
    /** 总数 */
    total: number;
    /** 可访问的数量 */
    existsCount: number;
    /** 不可访问的数量 */
    notExistsCount: number;
    /** 失败的数量（网络错误等） */
    failedCount: number;
    /** 各 URL 检测结果 */
    results: RemoteLinkResult[];
}

/**
 * 单个远程链接检测结果
 *
 * @public
 */
export interface RemoteLinkResult {
    /** URL */
    url: string;
    /** 是否可访问 */
    exists: boolean;
    /** HTTP 状态码 */
    statusCode?: number;
    /** 错误信息（含完整 cause 链） */
    error?: string;
    /** 请求耗时（毫秒） */
    durationMs?: number;
    /** 末次响应的响应头（仅当收到 HTTP 响应时存在） */
    responseHeaders?: Record<string, string>;
    /** 是否发生了重定向 */
    redirected?: boolean;
    /** 重定向后的最终 URL */
    finalUrl?: string;
}

/**
 * 本地链接检测选项
 *
 * @public
 */
export interface CheckLocalLinksOptions {
    /** 项目根目录：本地路径按 baseDir 解析失败时，回退到项目根解析 */
    projectRoot?: string;
    /** 是否解析同文档 heading anchor（#anchor） */
    resolveAnchors?: boolean;
    /** 源文本：解析 anchor 时需要从中提取 heading slug */
    sourceText?: string;
}

/**
 * 本地链接检测结果
 *
 * @public
 */
export interface LocalCheckResult {
    /** 总数 */
    total: number;
    /** 存在的数量 */
    existsCount: number;
    /** 不存在的数量 */
    missingCount: number;
    /** 各路径检测结果 */
    results: LocalLinkResult[];
}

/**
 * 单个本地链接检测结果
 *
 * @public
 */
export interface LocalLinkResult {
    /** 原始路径 */
    url: string;
    /** 文件是否存在 */
    exists: boolean;
    /** 解析后的绝对路径 */
    absPath: string;
}

/**
 * 链接提取选项
 *
 * @public
 */
export interface ExtractLinksOptions {
    /** 自定义链接匹配正则（默认匹配 http/https URL 和 Markdown/HTML 语法） */
    pattern?: RegExp;
    /** 是否去重（基于 URL 字符串），默认 true */
    deduplicate?: boolean;
    /** 域名过滤：只保留匹配该域名的远程 URL（精确匹配或子域名匹配） */
    filterDomain?: string;
    /** 是否包含本地相对路径（默认 false，只提取远程 URL） */
    includeLocal?: boolean;
}

/**
 * 提取结果（remote/local 分离）
 *
 * @public
 */
export interface ExtractedLinks {
    /** 远程 URL 列表（http/https/协议相对） */
    remote: string[];
    /** 本地路径列表 */
    local: string[];
}

/**
 * 顶层统一检测选项
 *
 * @public
 */
export interface CheckLinksOptions {
    // 提取选项
    /** 自定义链接匹配正则 */
    pattern?: RegExp;
    /** 是否去重，默认 true */
    deduplicate?: boolean;
    /** 域名过滤 */
    filterDomain?: string;
    /** 是否包含本地路径，默认 false */
    includeLocal?: boolean;
    /** 是否跳过本地路径检查（优先级高于 includeLocal），默认 false */
    skipLocal?: boolean;
    /** 是否跳过远程 URL 检查，默认 false */
    skipHttp?: boolean;
    // 本地检查选项
    /** 项目根目录：本地路径按 baseDir 解析失败时，回退到项目根解析 */
    projectRoot?: string;
    /** 是否解析同文档 heading anchor（#anchor） */
    resolveAnchors?: boolean;
    // 远程检查选项
    /** 请求超时（毫秒） */
    timeout?: number;
    /** 并发数 */
    concurrency?: number;
    /** 是否跟随重定向 */
    followRedirects?: boolean;
    /** 自定义 fetch 函数 */
    fetch?: typeof globalThis.fetch;
    /** 自定义请求头 */
    headers?: Record<string, string>;
}

/**
 * 单个链接检查结果（联合类型）
 *
 * @public
 */
export interface LinkCheckResult {
    /** 链接（远程 URL 或本地路径） */
    url: string;
    /** 类型 */
    type: "remote" | "local";
    /** 是否可访问/存在 */
    exists: boolean;
    /** HTTP 状态码（仅远程） */
    statusCode?: number;
    /** 错误信息 */
    error?: string;
    /** 请求耗时（毫秒，仅远程） */
    durationMs?: number;
    /** 末次响应的响应头（仅远程且收到 HTTP 响应时） */
    responseHeaders?: Record<string, string>;
    /** 是否发生了重定向（仅远程） */
    redirected?: boolean;
    /** 重定向后的最终 URL（仅远程） */
    finalUrl?: string;
    /** 绝对路径（仅本地） */
    absPath?: string;
}

/**
 * 顶层统一检测结果
 *
 * @public
 */
export interface CheckLinksResult {
    /** 链接总数 */
    total: number;
    /** 远程链接数 */
    remoteCount: number;
    /** 本地链接数 */
    localCount: number;
    /** 远程可访问数 */
    remoteExistsCount: number;
    /** 远程不可访问数 */
    remoteNotFoundCount: number;
    /** 远程失败数（网络错误） */
    remoteFailedCount: number;
    /** 本地存在数 */
    localExistsCount: number;
    /** 本地不存在数 */
    localMissingCount: number;
    /** 各链接检测结果 */
    results: LinkCheckResult[];
}

// ==================== 常量 ====================

/** 默认请求超时（毫秒） */
const DEFAULT_TIMEOUT = 5000;

/** 默认并发数 */
const DEFAULT_CONCURRENCY = 5;

/** 默认链接匹配正则 */
const DEFAULT_LINK_PATTERN =
    /(?:!?\[[^\]]*\]\(([^)]+)\)|<[^>]+(?:src|href)=["']([^"']+)["']|https?:\/\/[^\s)>\]`]+)/g;

// ==================== 内部工具函数 ====================

/** cause 链最大拼接深度（防深层嵌套与循环引用） */
const MAX_CAUSE_DEPTH = 5;

/**
 * 沿 error.cause 链拼接完整错误信息
 *
 * Node 22+ fetch（undici）网络错误的 message 恒为 "fetch failed"，
 * 真实原因（ENOTFOUND / ECONNREFUSED / CERT_HAS_EXPIRED / redirect count exceeded 等）
 * 在可能多级嵌套的 cause 链上。本函数逐级拼接 message（去重、防循环），
 * 输出形如 `fetch failed: connect ECONNREFUSED 1.2.3.4:443`。
 *
 * @internal
 */
function formatErrorCause(error: unknown): string {
    const parts: string[] = [];
    const seen = new Set<unknown>();
    let current: unknown = error;

    while (current != null && parts.length < MAX_CAUSE_DEPTH && !seen.has(current)) {
        seen.add(current);
        const message =
            current instanceof Error
                ? current.message || current.name
                : typeof current === "string"
                  ? current
                  : typeof current === "object"
                    ? JSON.stringify(current)
                    : String(current as string | number | boolean);
        if (message && parts[parts.length - 1] !== message && !parts.includes(message)) {
            parts.push(message);
        }
        current = current instanceof Error ? current.cause : undefined;
    }

    return parts.join(": ");
}

/**
 * 将 Headers 转为普通对象
 *
 * @internal
 */
function headersToRecord(headers: Headers): Record<string, string> {
    const record: Record<string, string> = {};
    headers.forEach((value, key) => {
        record[key] = value;
    });
    return record;
}

/**
 * 使用 fetch API 发送请求并返回结果
 *
 * @internal
 */
async function fetchWithTimeout(
    url: string,
    options: {
        method: string;
        signal: AbortSignal;
        redirect: RequestRedirect;
        headers?: Record<string, string>;
    },
    fetchFn: typeof globalThis.fetch,
): Promise<{
    status: number;
    ok: boolean;
    responseHeaders: Record<string, string>;
    redirected: boolean;
    finalUrl: string;
}> {
    const response = await fetchFn(url, options);
    return {
        status: response.status,
        ok: response.ok,
        responseHeaders: headersToRecord(response.headers),
        redirected: response.redirected,
        finalUrl: response.url,
    };
}

/**
 * 降级为 GET 请求（带 Range header）
 *
 * 使用独立的 AbortController 与超时计时：HEAD 消耗的时间不计入 GET 降级，
 * 避免慢响应场景下降级 GET 被 HEAD 的剩余 signal 立即 abort。
 *
 * @internal
 */
async function fallbackGetRequest(
    url: string,
    timeout: number,
    headers: Record<string, string> | undefined,
    fetchFn: typeof globalThis.fetch,
): Promise<UrlExistsResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const result = await fetchWithTimeout(
            url,
            {
                method: "GET",
                signal: controller.signal,
                redirect: "follow",
                headers: { ...headers, Range: "bytes=0-0" },
            },
            fetchFn,
        );
        return {
            exists: result.ok || result.status === 206,
            statusCode: result.status,
            responseHeaders: result.responseHeaders,
            redirected: result.redirected,
            finalUrl: result.finalUrl,
        };
    } catch (error) {
        return { exists: false, error: formatErrorCause(error) };
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * 判断是否为本地路径
 *
 * @internal
 */
function isLocalPath(src: string): boolean {
    if (isWebSource(src)) return false;
    return true;
}

/**
 * 从文本中提取所有 heading slug（GitHub 风格）
 *
 * @internal
 */
function extractHeadingSlugs(text: string): Set<string> {
    const slugs = new Set<string>();
    const pattern = /^(#{1,6})\s+(.+)$/gm;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
        const headingText = match[2].trim();
        if (headingText) {
            slugs.add(slug(headingText));
        }
    }
    return slugs;
}

/**
 * 判断是否为 anchor-only 路径
 *
 * @internal
 */
function isAnchorPath(path: string): boolean {
    return path.startsWith("#");
}

/**
 * 使用多个候选目录解析本地路径
 *
 * - 先用 baseDir（文件所在目录）解析
 * - 若不存在且 projectRoot ≠ baseDir，用 projectRoot 回退解析
 * - 若指定了 projectRoot，解析后的路径必须在 projectRoot 内（边界约束）
 *
 * @internal
 */
function resolveLocalPath(
    path: string,
    baseDir: string,
    projectRoot?: string,
): { absPath: string; exists: boolean } {
    const candidates: string[] = [];
    candidates.push(isAbsolute(path) ? resolve(path) : resolve(baseDir, path));
    if (projectRoot && projectRoot !== baseDir) {
        candidates.push(isAbsolute(path) ? resolve(path) : resolve(projectRoot, path));
    }

    // Windows 下 resolve() 返回反斜杠，直接 startsWith 会永远失败；统一转正斜杠再比较。
    const toSlash = (p: string): string => p.replace(/\\/g, "/");
    const normalizedRoot = projectRoot ? toSlash(resolve(projectRoot)) : undefined;
    const rootPrefix = normalizedRoot ? `${normalizedRoot}/` : undefined;

    for (const absPath of candidates) {
        if (!existsSync(absPath)) continue;
        const slashAbs = toSlash(absPath);
        if (rootPrefix && !slashAbs.startsWith(rootPrefix) && slashAbs !== normalizedRoot) {
            continue;
        }
        return { absPath, exists: true };
    }
    return { absPath: candidates[0] ?? "", exists: false };
}

/**
 * 域名匹配（精确匹配或子域名匹配）
 *
 * @internal
 */
function matchesDomain(url: string, domain: string): boolean {
    try {
        const parsed = new URL(url);
        return parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`);
    } catch {
        return false;
    }
}

// ==================== 公开 API ====================

/**
 * 检测单个 URL 是否存在
 *
 * @param url - 要检测的 URL
 * @param options - 检测选项
 * @returns 检测结果
 *
 * @example
 * ```typescript
 * import { checkUrlExists } from '@cmtx/asset';
 *
 * const result = await checkUrlExists('https://example.com/image.png');
 * if (result.exists) {
 *     console.log(`URL exists (HTTP ${result.statusCode})`);
 * } else {
 *     console.log(`URL not found: ${result.error}`);
 * }
 * ```
 *
 * @public
 */
export async function checkUrlExists(
    url: string,
    options?: CheckUrlExistsOptions,
): Promise<UrlExistsResult> {
    const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
    const fetchFn = options?.fetch ?? globalThis.fetch;
    const headers = options?.headers;
    const redirect = options?.followRedirects === false ? "manual" : "follow";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const result = await fetchWithTimeout(
            url,
            {
                method: "HEAD",
                signal: controller.signal,
                redirect,
                headers,
            },
            fetchFn,
        );

        // HEAD 不支持时降级为 GET
        if (result.status === 405 || result.status === 501) {
            return await fallbackGetRequest(url, timeout, headers, fetchFn);
        }

        return {
            exists: result.ok,
            statusCode: result.status,
            responseHeaders: result.responseHeaders,
            redirected: result.redirected,
            finalUrl: result.finalUrl,
        };
    } catch (error) {
        return { exists: false, error: formatErrorCause(error) };
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * 批量检测远程 HTTP 链接的可访问性
 *
 * @param urls - 要检测的远程 URL 列表
 * @param options - 检测选项
 * @returns 批量检测结果
 *
 * @example
 * ```typescript
 * import { checkRemoteLinks } from '@cmtx/asset';
 *
 * const result = await checkRemoteLinks([
 *     'https://example.com/image1.png',
 *     'https://example.com/image2.png',
 * ], { concurrency: 3 });
 *
 * console.log(`${result.existsCount}/${result.total} URLs exist`);
 * ```
 *
 * @public
 */
export async function checkRemoteLinks(
    urls: string[],
    options?: CheckRemoteLinksOptions,
): Promise<RemoteCheckResult> {
    const concurrency = options?.concurrency ?? DEFAULT_CONCURRENCY;
    const continueOnError = options?.continueOnError !== false;
    const limit = pLimit(concurrency);

    const results: RemoteLinkResult[] = [];
    let existsCount = 0;
    let notExistsCount = 0;
    let failedCount = 0;
    let aborted = false;

    const tasks = urls.map((url) =>
        limit(async () => {
            if (aborted) return;

            const startTime = Date.now();
            const result = await checkUrlExists(url, options);
            const durationMs = Date.now() - startTime;
            const entry: RemoteLinkResult = {
                url,
                exists: result.exists,
                statusCode: result.statusCode,
                error: result.error,
                durationMs,
                responseHeaders: result.responseHeaders,
                redirected: result.redirected,
                finalUrl: result.finalUrl,
            };
            results.push(entry);

            if (result.error) {
                failedCount++;
                if (!continueOnError) {
                    aborted = true;
                    throw new Error(result.error);
                }
            } else if (result.exists) {
                existsCount++;
            } else {
                notExistsCount++;
            }
        }),
    );

    try {
        await Promise.all(tasks);
    } catch (error) {
        if (!continueOnError) {
            throw error;
        }
    }

    return {
        total: urls.length,
        existsCount,
        notExistsCount,
        failedCount,
        results,
    };
}

/**
 * 检查本地文件路径是否存在
 *
 * @param paths - 本地路径列表（相对路径或绝对路径）
 * @param baseDir - 基础目录（用于解析相对路径）
 * @param _options - 检测选项（预留）
 * @returns 批量检测结果
 *
 * @example
 * ```typescript
 * import { checkLocalLinks } from '@cmtx/asset';
 *
 * const result = await checkLocalLinks(
 *     ['./images/logo.png', '../assets/missing.png'],
 *     '/path/to/project',
 * );
 *
 * console.log(`${result.existsCount}/${result.total} files exist`);
 * ```
 *
 * @public
 */
/**
 * 解析本地路径为文件路径和 anchor 片段
 *
 * @internal
 */
function splitLocalPath(path: string): { filePath: string; anchor?: string } {
    const hashIndex = path.indexOf("#");
    if (hashIndex === -1) return { filePath: path };
    return {
        filePath: path.slice(0, hashIndex),
        anchor: path.slice(hashIndex + 1),
    };
}

/**
 * 读取文件内容并提取 heading slug（带缓存）
 *
 * @internal
 */
function getHeadingSlugsForFile(absPath: string): Set<string> | undefined {
    try {
        const text = readFileSync(absPath, "utf-8");
        return extractHeadingSlugs(text);
    } catch {
        return undefined;
    }
}

function resolveAnchorOnly(path: string, currentFileSlugs?: Set<string>): boolean {
    const anchor = path.slice(1);
    return anchor === "" || (currentFileSlugs?.has(anchor) ?? false);
}

function resolveFileAnchor(
    absPath: string,
    anchor: string,
    fileSlugCache: Map<string, Set<string> | undefined>,
): boolean {
    let slugs = fileSlugCache.get(absPath);
    if (slugs === undefined && !fileSlugCache.has(absPath)) {
        slugs = getHeadingSlugsForFile(absPath);
        fileSlugCache.set(absPath, slugs);
    }
    return slugs?.has(anchor) ?? false;
}

export async function checkLocalLinks(
    paths: string[],
    baseDir: string,
    options?: CheckLocalLinksOptions,
): Promise<LocalCheckResult> {
    const projectRoot = options?.projectRoot;
    const resolveAnchors = options?.resolveAnchors === true;
    const currentFileSlugs =
        resolveAnchors && options?.sourceText ? extractHeadingSlugs(options.sourceText) : undefined;
    const fileSlugCache = new Map<string, Set<string> | undefined>();

    const results: LocalLinkResult[] = [];
    let existsCount = 0;
    let missingCount = 0;

    for (const path of paths) {
        let exists: boolean;
        let absPath: string;

        if (resolveAnchors && isAnchorPath(path)) {
            exists = resolveAnchorOnly(path, currentFileSlugs);
            absPath = path;
        } else {
            const { filePath, anchor } = splitLocalPath(path);
            const resolved = resolveLocalPath(filePath, baseDir, projectRoot);
            absPath = resolved.absPath;
            exists = resolved.exists;

            if (resolveAnchors && exists && anchor !== undefined && anchor !== "") {
                exists = filePath
                    ? resolveFileAnchor(absPath, anchor, fileSlugCache)
                    : (currentFileSlugs?.has(anchor) ?? false);
            }
        }

        results.push({ url: path, exists, absPath });
        if (exists) {
            existsCount++;
        } else {
            missingCount++;
        }
    }

    return {
        total: paths.length,
        existsCount,
        missingCount,
        results,
    };
}

/**
 * 从文本中提取所有链接，按远程/本地分离
 *
 * 支持的链接格式：
 * - Markdown 图片：`![alt](url)`
 * - Markdown 链接：`[text](url)`
 * - HTML img：`<img src="url">`
 * - HTML a：`<a href="url">`
 * - 纯文本 URL：`https://example.com/path`
 *
 * @param text - 要提取链接的文本
 * @param options - 提取选项
 * @returns 提取的链接（remote/local 分离）
 *
 * @example
 * ```typescript
 * import { extractLinks } from '@cmtx/asset';
 *
 * const links = extractLinks(`
 *   ![logo](https://example.com/logo.png)
 *   [docs](https://example.com/docs)
 *   Visit https://example.com/path
 *   See ![local](./images/local.png)
 * `, { includeLocal: true });
 *
 * // links.remote: ['https://example.com/logo.png', 'https://example.com/docs', 'https://example.com/path']
 * // links.local: ['./images/local.png']
 * ```
 *
 * @public
 */
export function extractLinks(text: string, options?: ExtractLinksOptions): ExtractedLinks {
    const pattern = options?.pattern ?? DEFAULT_LINK_PATTERN;
    const deduplicate = options?.deduplicate !== false;
    const filterDomain = options?.filterDomain;
    const includeLocal = options?.includeLocal === true;

    const resetPattern = new RegExp(
        pattern.source,
        pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g",
    );
    const remote: string[] = [];
    const local: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = resetPattern.exec(text)) !== null) {
        const url = match[1] || match[2] || match[0];
        if (!url) continue;

        if (isLocalPath(url)) {
            if (includeLocal) {
                local.push(url);
            }
        } else {
            // 远程 URL
            if (filterDomain && !matchesDomain(url, filterDomain)) {
                continue;
            }
            remote.push(url);
        }
    }

    const result: ExtractedLinks = {
        remote: deduplicate ? [...new Set(remote)] : remote,
        local: deduplicate ? [...new Set(local)] : local,
    };

    return result;
}

/**
 * 从文本中提取所有链接并检测可访问性（顶层统一 API）
 *
 * 组合 `extractLinks` + `checkRemoteLinks` + `checkLocalLinks`，
 * 一次调用完成提取、远程检测、本地检查，返回合并结果。
 *
 * @param text - 要检测的文本
 * @param baseDir - 基础目录（用于解析本地相对路径）
 * @param options - 检测选项
 * @returns 包含远程和本地链接检测的合并结果
 *
 * @example
 * ```typescript
 * import { checkLinks } from '@cmtx/asset';
 *
 * const result = await checkLinks(`
 *   ![image1](https://example.com/valid.png)
 *   ![image2](https://example.com/missing.png)
 *   ![local](./images/logo.png)
 * `, '/path/to/project', { includeLocal: true, concurrency: 3 });
 *
 * console.log(`${result.remoteExistsCount}/${result.remoteCount} remote URLs exist`);
 * console.log(`${result.localExistsCount}/${result.localCount} local files exist`);
 * ```
 *
 * @public
 */
export async function checkLinks(
    text: string,
    baseDir: string,
    options?: CheckLinksOptions,
): Promise<CheckLinksResult> {
    const extracted = extractLinks(text, {
        pattern: options?.pattern,
        deduplicate: options?.deduplicate,
        filterDomain: options?.filterDomain,
        includeLocal: options?.skipLocal ? false : options?.includeLocal,
    });

    const results: LinkCheckResult[] = [];

    // 远程检测
    const remoteResult = options?.skipHttp
        ? { total: 0, existsCount: 0, notExistsCount: 0, failedCount: 0, results: [] }
        : await checkRemoteLinks(extracted.remote, {
              timeout: options?.timeout,
              concurrency: options?.concurrency,
              followRedirects: options?.followRedirects,
              fetch: options?.fetch,
              headers: options?.headers,
          });

    for (const r of remoteResult.results) {
        results.push({
            url: r.url,
            type: "remote",
            exists: r.exists,
            statusCode: r.statusCode,
            error: r.error,
            durationMs: r.durationMs,
            responseHeaders: r.responseHeaders,
            redirected: r.redirected,
            finalUrl: r.finalUrl,
        });
    }

    // 本地检查
    const localResult = options?.skipLocal
        ? { total: 0, existsCount: 0, missingCount: 0, results: [] }
        : await checkLocalLinks(extracted.local, baseDir, {
              projectRoot: options?.projectRoot,
              resolveAnchors: options?.resolveAnchors,
              sourceText: text,
          });

    for (const l of localResult.results) {
        results.push({
            url: l.url,
            type: "local",
            exists: l.exists,
            absPath: l.absPath,
        });
    }

    return {
        total: remoteResult.results.length + localResult.results.length,
        remoteCount: remoteResult.results.length,
        localCount: localResult.results.length,
        remoteExistsCount: remoteResult.existsCount,
        remoteNotFoundCount: remoteResult.notExistsCount,
        remoteFailedCount: remoteResult.failedCount,
        localExistsCount: localResult.existsCount,
        localMissingCount: localResult.missingCount,
        results,
    };
}
