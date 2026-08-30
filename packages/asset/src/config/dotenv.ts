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
 * 极简 .env 解析与自动加载
 *
 * @module config/dotenv
 * @description
 * 不引入第三方依赖，解析项目根 `.env` 与 `.cmtx/.env`，将变量注入配置加载时的
 * 环境变量解析器。process.env 始终优先于 .env 文件。
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import type { EnvResolver } from "../utils/env-substitution.js";

/**
 * 解析 .env 文件内容
 *
 * 支持：
 * - `#` 注释行与空行跳过
 * - 忽略行首 `export ` 前缀
 * - `KEY=VALUE` 形式
 * - 可选双引号包裹（自动剥离外层引号）
 * - `KEY=`（空值）
 *
 * 不支持：
 * - 行内注释（`KEY=value # comment` 的 `#` 会被当作值的一部分）
 * - 值内的 `${VAR}` 二次展开（交由已有的 substituteEnvVars 处理）
 *
 * @param content - .env 文件内容
 * @returns 解析后的键值对
 */
export function parseEnvFile(content: string): Record<string, string> {
    const result: Record<string, string> = {};

    for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        const stripped = line.replace(/^export\s+/, "");
        const eq = stripped.indexOf("=");
        if (eq === -1) continue;

        const key = stripped.slice(0, eq).trim();
        if (!key) continue;

        let value = stripped.slice(eq + 1).trim();
        if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
            value = value.slice(1, -1);
        }

        result[key] = value;
    }

    return result;
}

/**
 * 根据配置文件路径推导并加载 .env 文件，返回环境变量解析器
 *
 * 发现的 .env 候选（按"父目录先、配置目录后"的顺序合并，后者覆盖前者）：
 * 1. 当配置文件位于 `.cmtx/` 目录时，加载 `<.cmtx 父目录>/.env`
 * 2. 加载 `<配置所在目录>/.env`（如 `.cmtx/.env` 或根目录 `cmtx.config.yaml` 同目录）
 *
 * 返回的解析器优先返回 process.env 中的值，未命中时才回退到 .env 文件，
 * 确保 CI/Shell 注入的敏感变量不会被 .env 文件静默覆盖。
 *
 * @param configPath - 配置文件绝对或相对路径（通常来自 findDefaultConfig 或 --config）
 * @returns EnvResolver
 */
export function loadEnvForConfig(configPath: string): EnvResolver {
    const configDir = dirname(configPath).replace(/[\\/]$/, "");
    const fileOrder: string[] = [];

    if (configDir.endsWith(".cmtx")) {
        fileOrder.push(join(dirname(configDir), ".env"));
    }
    fileOrder.push(join(configDir, ".env"));

    const merged: Record<string, string> = {};
    for (const candidate of fileOrder) {
        if (existsSync(candidate)) {
            Object.assign(merged, parseEnvFile(readFileSync(candidate, "utf-8")));
        }
    }

    return (name: string): string | undefined => {
        const fromProcess = process.env[name];
        if (fromProcess !== undefined) return fromProcess;
        return merged[name];
    };
}
