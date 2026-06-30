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
 * compress 命令 - 压缩图片文件
 *
 * 用法：cmtx image compress <path> [options]
 * 示例：cmtx image compress ./images/ --quality 80 --format webp
 *       cmtx image compress photo.jpg --output ./compressed/
 */

import { readdir, stat } from "node:fs/promises";
import { resolve, join, extname } from "node:path";
import type { Argv, CommandModule } from "yargs";
import { compressFile, compressImages } from "@cmtx/asset/compress";
import type { CompressImageOptions, CompressImageResult } from "@cmtx/asset/compress";
import { ConfigLoader } from "@cmtx/asset/config";
import type { CmtxConfig } from "@cmtx/asset/config";
import { formatError, formatInfo } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".bmp", ".tiff"]);

export const command = "compress <path>";
export const description = "压缩图片文件（JPEG/PNG/WebP/AVIF），支持单文件或目录批量压缩";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("path", {
            description: "图片文件或目录路径",
            type: "string",
        })
        .option("quality", {
            alias: "q",
            description: "压缩质量 1-100",
            type: "number",
        })
        .option("format", {
            alias: "f",
            description: "目标格式（original/jpeg/png/webp/avif）",
            type: "string",
            choices: ["original", "jpeg", "png", "webp", "avif"],
        })
        .option("output", {
            alias: "o",
            description: "输出目录（不指定则覆盖原文件）",
            type: "string",
        })
        .option("config", {
            alias: "c",
            description: "配置文件路径",
            type: "string",
        })
        .option("verbose", {
            alias: "v",
            description: "详细输出",
            type: "boolean",
            default: false,
        });
}

interface CompressCommandOptions {
    path: string;
    quality?: number;
    format?: string;
    output?: string;
    config?: string;
    verbose: boolean;
}

async function collectImageFiles(dirPath: string): Promise<string[]> {
    const entries = await readdir(dirPath, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectImageFiles(fullPath)));
        } else if (IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
            files.push(fullPath);
        }
    }
    return files;
}

export async function handler(options: CompressCommandOptions): Promise<void> {
    const logger = createLogger(options.verbose);

    try {
        const targetPath = resolve(options.path);
        const targetStat = await stat(targetPath);

        let quality = options.quality;
        let format = options.format as CompressImageOptions["format"];
        let outputDir = options.output;

        if (options.config || (!quality && !format)) {
            const configLoader = new ConfigLoader();
            let cliConfig: CmtxConfig | undefined;
            if (options.config) {
                cliConfig = await configLoader.loadFromFile(options.config);
            } else {
                const defaultConfigPath = await configLoader.findDefaultConfig();
                if (defaultConfigPath) {
                    cliConfig = await configLoader.loadFromFile(defaultConfigPath);
                }
            }
            if (cliConfig) {
                const compressConfig = (cliConfig.rules?.["compress-image"] ?? {}) as Record<
                    string,
                    unknown
                >;
                quality = quality ?? (compressConfig.quality as number | undefined);
                format =
                    format ?? (compressConfig.format as CompressImageOptions["format"] | undefined);
            }
        }

        const compressOptions = {
            quality: quality ?? 80,
            format: (format ?? "original") as CompressImageOptions["format"],
            outputDir,
        };

        if (targetStat.isDirectory()) {
            logger.info(`扫描目录：${targetPath}`);
            const files = await collectImageFiles(targetPath);
            if (files.length === 0) {
                console.log(formatInfo("目录中没有找到图片文件"));
                return;
            }
            logger.info(`找到 ${files.length} 个图片文件`);

            const results = await compressImages(files, compressOptions);
            printResults(results, logger);
        } else {
            logger.info(`压缩文件：${targetPath}`);
            const result = await compressFile(targetPath, compressOptions);
            printResults([result], logger);
        }
    } catch (error) {
        const message = error instanceof Error ? error : new Error(String(error));
        console.error(formatError(message));
        process.exit(1);
    }
}

function printResults(
    results: CompressImageResult[],
    logger: ReturnType<typeof createLogger>,
): void {
    let totalOriginal = 0;
    let totalCompressed = 0;

    for (const r of results) {
        totalOriginal += r.originalSize;
        totalCompressed += r.compressedSize;
        if (logger) {
            const saved = r.originalSize - r.compressedSize;
            const pct = ((1 - r.ratio) * 100).toFixed(1);
            logger.info(
                `  ${r.inputPath} → ${saved > 0 ? `-${(saved / 1024).toFixed(1)} KB (${pct}%)` : "无变化"}`,
            );
        }
    }

    const totalSaved = totalOriginal - totalCompressed;
    const report = [
        `压缩完成！`,
        `  文件数：${results.length}`,
        `  节省：${totalSaved > 0 ? `${(totalSaved / 1024).toFixed(1)} KB` : "无变化"}`,
    ];
    console.log(formatInfo(report.join("\n")));
}

const compressModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as CompressCommandOptions),
};

export default compressModule;
