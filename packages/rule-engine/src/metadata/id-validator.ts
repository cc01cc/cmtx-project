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

/* eslint-disable no-console */

import { glob } from "tinyglobby";
import { MarkdownMetadataExtractor } from "./markdown-metadata-extractor.js";
import { consoleLogger } from "@cmtx/core";

/**
 * ID 唯一性检查选项
 */
export interface IsUniqueIdOptions {
    /** 是否区分大小写（默认：false，不区分大小写） */
    caseSensitive?: boolean;
}

/**
 * 检查单个文件是否包含指定 ID
 */
async function checkFileForId(
    filePath: string,
    normalizedNewId: string,
    caseSensitive: boolean,
    extractor: MarkdownMetadataExtractor,
): Promise<boolean | undefined> {
    try {
        const metadata = await extractor.extractFromFile(filePath);
        if (metadata.id) {
            const existingId = caseSensitive ? metadata.id : metadata.id.toLowerCase();
            if (existingId === normalizedNewId) {
                return false;
            }
        }
    } catch (error) {
        consoleLogger.warn(`Failed to extract metadata from ${filePath}:`, error);
    }
    return undefined;
}

/**
 * 检查 ID 在文档集合中是否唯一
 *
 * 遍历匹配指定 glob 模式的所有 Markdown 文件，检查 frontmatter 中的 id 字段
 * 是否与新 ID 冲突。支持大小写敏感/不敏感模式。
 *
 * @param newId - 要检查的新 ID
 * @param globPattern - 匹配文档的 glob 模式，如 "posts/**\/*.md"
 * @param options - 配置选项
 * @returns 如果 ID 唯一返回 true，否则返回 false
 *
 * @example
 * 基本用法
 * ```typescript
 * const isUnique = await isUniqueId('myId', 'posts/**\/*.md');
 * ```
 *
 * @example
 * 使用区分大小写模式
 * ```typescript
 * const isUnique = await isUniqueId('myId', '**\/*.md', { caseSensitive: true });
 * // 'myId' 和 'MyId' 被视为不同的 ID
 * ```
 *
 * @internal
 */
export async function isUniqueId(
    newId: string,
    globPattern: string,
    options: IsUniqueIdOptions = {},
): Promise<boolean> {
    const { caseSensitive = false } = options;

    // 规范化新 ID 以便比较
    const normalizedNewId = caseSensitive ? newId : newId.toLowerCase();

    try {
        // Windows 下调用方常传入 path.join() 拼出的反斜杠绝对路径；反斜杠在 glob 中是转义符，
        // 会导致永远匹配不到文件。统一转正斜杠后再匹配（tinyglobby 在 Windows 支持正斜杠绝对路径）。
        const files = await glob(globPattern.replace(/\\/g, "/"));

        if (files.length === 0) {
            // 没有找到匹配的文件，ID 唯一
            return true;
        }

        // 创建提取器实例
        const extractor = new MarkdownMetadataExtractor();

        // 检查每个文件
        for (const filePath of files) {
            const result = await checkFileForId(
                filePath,
                normalizedNewId,
                caseSensitive,
                extractor,
            );
            if (result === false) {
                return false;
            }
        }

        // 未找到重复的 ID，ID 唯一
        return true;
    } catch (error) {
        // 在 glob 或其他操作失败时，假设 ID 唯一
        consoleLogger.warn("Error checking ID uniqueness:", error);
        return true;
    }
}
