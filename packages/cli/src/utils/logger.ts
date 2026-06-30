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
 * CLI Logger Module
 *
 * @module cli-logger
 * @description
 * 手写日志实现，零依赖。支持控制台输出和文件日志按日轮转。
 * 替代原先基于 winston + winston-daily-rotate-file 的实现。
 *
 * @remarks
 * 这是 @cmtx/core Logger interface 的 CLI 实现。
 * 仅限 @cmtx/cli 使用，其他包应通过 @cmtx/core 的 Logger interface 接入。
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { type Logger } from "@cmtx/core";

const MAX_LOG_DAYS = 14;

/**
 * CLI Logger 配置选项
 *
 * @public
 */
export interface CliLoggerOptions {
    /** 日志级别，默认 'info' */
    level?: string;
    /** 日志目录，默认系统临时目录下的 'cmtx-logs' */
    logDir?: string;
    /** 是否静默（禁用控制台输出），默认 true */
    silent?: boolean;
    /** 是否禁用文件日志，默认 false */
    disableFile?: boolean;
}

const LEVEL_PRIORITY: Record<string, number> = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3,
};

function shouldLog(level: string, configured: string): boolean {
    const a = LEVEL_PRIORITY[level] ?? 0;
    const b = LEVEL_PRIORITY[configured] ?? 2;
    return a <= b;
}

function formatTimestamp(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatLogLine(level: string, message: string, args: unknown[]): string {
    let line = `${formatTimestamp()} ${level.toUpperCase()} ${message}`;
    if (args.length > 0) {
        const first = args[0];
        if (first instanceof Error) {
            line += ` ${JSON.stringify({ message: first.message, stack: first.stack?.split("\n").slice(0, 3).join("\\n") })}`;
        } else if (args.length === 1 && typeof first === "object") {
            const cleaned = Object.fromEntries(
                Object.entries(first as Record<string, unknown>).filter(
                    ([k]) => k !== "timestamp" && k !== "level" && k !== "message",
                ),
            );
            if (Object.keys(cleaned).length > 0) line += ` ${JSON.stringify(cleaned)}`;
        } else {
            const cleaned = args.filter((a) => !(a instanceof Error));
            if (cleaned.length > 0) line += ` ${JSON.stringify(cleaned)}`;
        }
    }
    return line + "\n";
}

/**
 * 创建 CLI Logger 实例
 *
 * @remarks
 * 零依赖手写实现，支持控制台和文件双输出。
 * 文件日志按日轮转，保留 14 天。
 *
 * @param options - 日志配置对象，或 verbose(启用控制台输出) / quiet(禁用控制台输出) 简短参数
 * @returns 符合 @cmtx/core Logger interface 的实例
 *
 * @example
 * ```typescript
 * import { createLogger } from './utils/logger.js';
 *
 * // 对象形式
 * const logger = createLogger({ silent: false });
 *
 * // 简短参数形式（兼容旧签名）
 * const logger = createLogger(true); // verbose, 相当于 { silent: false }
 * ```
 *
 * @public
 */
export function createLogger(options?: CliLoggerOptions | boolean, _quiet?: boolean): Logger;
export function createLogger(options: CliLoggerOptions | boolean = {}, _quiet?: boolean): Logger {
    const opts: CliLoggerOptions = typeof options === "boolean" ? { silent: !options } : options;
    const { level: configLevel = "info", logDir, silent = true, disableFile = false } = opts;
    const activeLevel = configLevel;

    let filePath: string | null = null;

    if (!disableFile) {
        const dir = logDir || getDefaultLogDir();
        try {
            fs.mkdirSync(dir, { recursive: true });
            const today = getDateKey();
            filePath = path.join(dir, `${today}.log`);
            // Cleanup old logs (>14d) on first use
            cleanupOldLogs(dir);
        } catch {
            filePath = null;
        }
    }

    function write(level: string, message: string, args: unknown[]): void {
        if (!shouldLog(level, activeLevel)) return;

        const line = formatLogLine(level, message, args);

        if (!silent) {
            const stream = level === "warn" || level === "error" ? process.stderr : process.stdout;
            stream.write(line);
        }

        if (filePath) {
            fs.appendFile(filePath, line, () => {});
        }
    }

    return {
        debug: (message: string, ...args: unknown[]) => write("debug", message, args),
        info: (message: string, ...args: unknown[]) => write("info", message, args),
        warn: (message: string, ...args: unknown[]) => write("warn", message, args),
        error: (message: string, ...args: unknown[]) => write("error", message, args),
    };
}

function getDateKey(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getDefaultLogDir(): string {
    return path.join(os.tmpdir(), "cmtx-logs");
}

function cleanupOldLogs(dir: string): void {
    try {
        const files = fs.readdirSync(dir);
        const now = Date.now();
        for (const f of files) {
            if (!f.endsWith(".log")) continue;
            const m = f.match(/^(\d{4}-\d{2}-\d{2})\.log$/);
            if (!m) continue;
            const age = (now - new Date(m[1]).getTime()) / 86400000;
            if (age > MAX_LOG_DAYS) {
                fs.unlinkSync(path.join(dir, f));
            }
        }
    } catch {
        /* cleanup best-effort */
    }
}
