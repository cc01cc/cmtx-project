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
/**
 * download 命令 - 下载 Markdown 中的远程图片到本地
 *
 * 使用 @cmtx/asset/download 的 DownloadService 实现。
 */

import { resolve } from "node:path";
import type { DownloadOptions, DownloadProgress } from "@cmtx/asset/download";
import { createDownloadService } from "@cmtx/asset/download";
import type { Argv, CommandModule } from "yargs";
import type { DownloadResult } from "@cmtx/asset/download";
import type { DownloadCommandOptions } from "../../types/cli.js";
import { formatError, formatInfo, formatSuccess, formatWarning } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

export const command = "download <input>";
export const describe = "下载 Markdown 中的远程图片到本地";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("input", {
            description: "Markdown 文件路径或 URL",
            type: "string",
            demandOption: true,
        })
        .option("output-dir", {
            alias: "o",
            description: "输出目录（必填）",
            type: "string",
            demandOption: true,
        })
        .option("domain", {
            alias: "d",
            description: "只下载指定域名的图片",
            type: "string",
        })
        .option("naming-template", {
            alias: "n",
            description:
                "文件命名模板，支持变量：{original}, {hash}, {timestamp}, {date}, {sequence}",
            type: "string",
            default: "{original}{ext}",
        })
        .option("concurrency", {
            alias: "c",
            description: "并发数",
            type: "number",
            default: 5,
        })
        .option("overwrite", {
            description: "覆盖已存在的文件",
            type: "boolean",
            default: false,
        })
        .option("dry-run", {
            description: "预览模式，不实际下载",
            type: "boolean",
            default: false,
        })
        .option("verbose", {
            alias: "v",
            description: "显示详细信息",
            type: "boolean",
            default: false,
        });
}

function printDownloadResult(result: DownloadResult, verbose?: boolean): void {
    console.log("");
    console.log(formatInfo("下载完成:"));
    console.log(`  总数: ${result.total}`);
    console.log(`  ${formatSuccess("成功")}: ${result.succeeded}`);
    if (result.skipped > 0) {
        console.log(`  ${formatWarning("跳过")}: ${result.skipped}`);
    }
    if (result.failed > 0) {
        console.log(`  ${formatError("失败")}: ${result.failed}`);
    }

    if (verbose && result.items.length > 0) {
        console.log("");
        console.log(formatInfo("下载的文件:"));
        for (const item of result.items) {
            if (item.success && !item.skipped) {
                console.log(`  ${formatSuccess("✓")} ${item.fileName} (${item.size} bytes)`);
            }
        }
    }

    if (result.errors.length > 0) {
        console.log("");
        console.log(formatError("错误详情:"));
        for (const error of result.errors) {
            console.log(`  ${error.url}: ${error.error}`);
        }
    }
}

export async function handler(options: DownloadCommandOptions): Promise<void> {
    const log = createLogger(options.verbose);

    log.debug(`开始下载: ${options.input}`);
    log.debug(`输出目录: ${options.outputDir}`);
    log.debug(`命名模板: ${options.namingTemplate}`);
    log.debug(`并发数: ${options.concurrency}`);

    const inputPath = resolve(options.input);
    const outputDir = resolve(options.outputDir);

    // 进度回调
    const onProgress = (progress: DownloadProgress) => {
        if (options.verbose) {
            const status =
                progress.status === "completed"
                    ? formatSuccess("完成")
                    : progress.status === "failed"
                      ? formatError("失败")
                      : progress.status === "skipped"
                        ? formatWarning("跳过")
                        : "下载中";
            log.info(`  [${progress.current}/${progress.total}] ${progress.fileName}: ${status}`);
        }
    };

    // 创建下载选项
    const downloadOptions: DownloadOptions = {
        outputDir,
        namingTemplate: options.namingTemplate,
        domain: options.domain,
        concurrency: options.concurrency,
        overwrite: options.overwrite,
        onProgress,
        debug: options.verbose,
    };

    // 预览模式
    if (options["dry-run"]) {
        log.info(formatInfo("预览模式：不实际下载文件"));
        log.info(`将从 ${inputPath} 下载图片到 ${outputDir}`);
        return;
    }

    try {
        // 创建下载服务
        const service = createDownloadService({ options: downloadOptions });

        // 执行下载
        const result = await service.downloadFromMarkdown(inputPath);

        // 输出结果
        printDownloadResult(result, options.verbose);
        process.exit(result.failed > 0 ? 1 : 0);
    } catch (error) {
        console.error(
            formatError(`下载失败: ${error instanceof Error ? error.message : String(error)}`),
        );
        process.exit(1);
    }
}

const downloadModule: CommandModule = {
    command,
    describe,
    builder,
    handler: (args) => handler(args as unknown as DownloadCommandOptions),
};

export default downloadModule;
