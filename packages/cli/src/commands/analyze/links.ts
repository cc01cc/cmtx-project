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
import { readFile } from "node:fs/promises";
import { statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { FileService } from "@cmtx/asset/file";
import { checkLinks } from "@cmtx/asset";
import type { Argv, CommandModule } from "yargs";
import type { CheckLinksCommandOptions } from "../../types/cli.js";
import {
    formatAggregatedLinksResult,
    formatError,
    formatLinksResult,
} from "../../utils/formatter.js";
import { aggregateResults, addFileResult } from "../../utils/link-aggregator.js";
import { createLogger } from "../../utils/logger.js";

export const command = "links [filePath]";
export const description = "检测文件、目录或标准输入中的链接可访问性";

/**
 * 移除 Markdown 文本中代码块与行内代码里的内容。
 * 仅用于链接检查，不影响原始文件。
 *
 * 实现采用行级扫描，避免正则嵌套导致闭合 fence 被误当作开 fence。
 */
export function stripCodeBlocks(text: string): string {
    const lines = text.split("\n");
    const out: string[] = [];
    let inFence = false;
    let fenceChar: string | null = null;
    let fenceLen = 0;

    for (const line of lines) {
        if (inFence) {
            const closeRe = new RegExp("^\\s*" + fenceChar + "{" + fenceLen + ",}\\s*$");
            if (closeRe.test(line)) {
                inFence = false;
                fenceChar = null;
                fenceLen = 0;
            }
            continue;
        }

        const openMatch = /^(\s*)(`{3,}|~{3,})\s*(.*)$/.exec(line);
        if (openMatch) {
            inFence = true;
            fenceChar = openMatch[2][0];
            fenceLen = openMatch[2].length;
            continue;
        }

        if (/^( {4}|\t)/.test(line)) {
            continue;
        }

        out.push(line);
    }

    return out.join("\n").replace(/`[^`]*`/g, "");
}

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("filePath", {
            description: "要检测的文件或目录路径",
            type: "string",
        })
        .option("stdin", {
            description: "从标准输入读取内容",
            type: "boolean",
        })
        .option("output", {
            alias: "o",
            description: "输出格式 (json|table|plain)",
            choices: ["json", "table", "plain"],
            default: "table",
            type: "string",
        })
        .option("concurrency", {
            alias: "c",
            description: "并发检测数",
            type: "number",
            default: 5,
        })
        .option("timeout", {
            alias: "t",
            description: "请求超时（毫秒）",
            type: "number",
            default: 5000,
        })
        .option("skip-local", {
            description: "跳过本地文件路径检查",
            type: "boolean",
            default: false,
        })
        .option("skip-http", {
            description: "跳过 HTTP URL 可达性检查",
            type: "boolean",
            default: false,
        })
        .option("skip-code-blocks", {
            description: "跳过代码块和行内代码中的链接",
            type: "boolean",
            default: false,
        })
        .option("resolve-anchors", {
            description: "解析同文档 heading anchor",
            type: "boolean",
            default: false,
        })
        .option("depth", {
            description: "目录递归深度（默认无限）",
            type: "number",
            default: Number.POSITIVE_INFINITY,
        })
        .option("glob", {
            description: "文件匹配模式",
            type: "string",
            default: "**/*.md",
        })
        .option("include-local", {
            description: "【已废弃】本地链接现在默认检查，使用 --skip-local 关闭",
            type: "boolean",
        })
        .option("filter-domain", {
            description: "只检测指定域名的 URL",
            type: "string",
        })
        .option("strict", {
            description: "严格模式：存在不可访问链接时退出码为 1",
            type: "boolean",
            default: false,
        });
}

async function readStdin(): Promise<string> {
    return new Promise((resolve, reject) => {
        let data = "";
        process.stdin.setEncoding("utf-8");
        process.stdin.on("data", (chunk) => {
            data += chunk;
        });
        process.stdin.on("end", () => resolve(data));
        process.stdin.on("error", reject);
    });
}

export function buildGlobPatterns(glob: string, depth: number): string[] {
    if (!Number.isFinite(depth)) return [glob];
    const suffix = glob.replace(/^\*\*\/?/, "");
    if (depth <= 0) return [suffix || "*.md"];
    const segments = Array.from({ length: depth }, () => "*").join("/");
    return [`${segments}/${suffix || "*.md"}`];
}

export function checkLinksOptionsFromCommand(options: CheckLinksCommandOptions) {
    return {
        concurrency: options.concurrency,
        timeout: options.timeout,
        includeLocal: !options["skip-local"],
        skipLocal: options["skip-local"],
        skipHttp: options["skip-http"],
        filterDomain: options["filter-domain"],
        projectRoot: options.projectRoot ? resolve(options.projectRoot) : undefined,
        resolveAnchors: options["resolve-anchors"],
    };
}

async function checkAndPrint(
    content: string,
    baseDir: string,
    options: CheckLinksCommandOptions,
): Promise<void> {
    const text = options["skip-code-blocks"] ? stripCodeBlocks(content) : content;
    const result = await checkLinks(text, baseDir, checkLinksOptionsFromCommand(options));

    console.log(
        formatLinksResult(result, (options.output ?? "table") as "json" | "table" | "plain"),
    );

    if (
        options.strict &&
        result.remoteNotFoundCount + result.remoteFailedCount + result.localMissingCount > 0
    ) {
        process.exit(1);
    }
}

async function checkDirectory(searchDir: string, options: CheckLinksCommandOptions): Promise<void> {
    const logger = createLogger(options.verbose, options.quiet);
    const fileService = new FileService();
    const patterns = buildGlobPatterns(
        options.glob ?? "**/*.md",
        options.depth ?? Number.POSITIVE_INFINITY,
    );
    const files = await fileService.scanDirectory(searchDir, { patterns });
    const aggregated = aggregateResults(searchDir, files);

    logger.info(`扫描目录: ${searchDir} (${files.length} 个文件)`);

    let hasReadError = false;

    for (const file of files) {
        try {
            const content = await readFile(file, "utf-8");
            const text = options["skip-code-blocks"] ? stripCodeBlocks(content) : content;
            const result = await checkLinks(
                text,
                dirname(file),
                checkLinksOptionsFromCommand(options),
            );
            addFileResult(aggregated, file, result);
        } catch (error) {
            hasReadError = true;
            const message = error instanceof Error ? error.message : String(error);
            logger.error(`读取文件失败: ${relative(searchDir, file)} - ${message}`);
        }
    }

    console.log(
        formatAggregatedLinksResult(
            aggregated,
            (options.output ?? "table") as "json" | "table" | "plain",
        ),
    );

    if (options.strict && (aggregated.brokenCount > 0 || hasReadError)) {
        process.exit(1);
    }
}

export async function handler(options: CheckLinksCommandOptions): Promise<void> {
    const logger = createLogger(options.verbose, options.quiet);

    if (options["include-local"] !== undefined) {
        logger.warn("--include-local 已废弃。本地链接现在默认检查，如需关闭请使用 --skip-local。");
    }

    try {
        if (options.stdin) {
            if (process.stdin.isTTY) {
                console.error(
                    "错误：标准输入未连接管道。请通过管道传递内容，或使用 filePath / check-url 命令。",
                );
                process.exit(1);
            }
            logger.info("从 stdin 读取内容...");
            const content = await readStdin();
            await checkAndPrint(content, process.cwd(), options);
            return;
        }

        if (!options.filePath) {
            console.error(
                "错误：请指定文件路径或 --stdin。运行 cmtx analyze links --help 查看帮助。",
            );
            process.exit(1);
        }

        const searchTarget = resolve(options.filePath);

        if (statSync(searchTarget).isDirectory()) {
            await checkDirectory(searchTarget, options);
        } else {
            logger.info(`读取文件: ${searchTarget}`);
            const content = await readFile(searchTarget, "utf-8");
            await checkAndPrint(content, dirname(searchTarget), options);
        }
    } catch (error) {
        const message = error instanceof Error ? error : String(error);
        console.error(formatError(message));
        process.exit(1);
    }
}

const linksModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as CheckLinksCommandOptions),
};

export default linksModule;
