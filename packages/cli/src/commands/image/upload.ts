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
 * upload 命令 - 上传图片到对象存储
 *
 * 三种模式互斥：
 *   cmtx image upload article.md                — Markdown 模式（解析文件中的图片引用）
 *   cmtx image upload --files img1.png img2.jpg  — 直接文件模式
 *   cmtx image upload --from-clipboard           — 剪切板模式
 *
 * 存储池选择（优先级）：
 *   1. --target <name>   CLI 参数
 *   2. rules["upload-images"].useStorage  配置文件
 *   3. "default"                          硬编码默认值
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { CmtxConfig, ResolvedStorage } from "@cmtx/asset/config";
import { ConfigLoader } from "@cmtx/asset/config";
import type { CompressImageOptions } from "@cmtx/asset";
import { batchUploadImages } from "@cmtx/asset/upload";
import type { CloudCredentials, StorageAdapter } from "@cmtx/storage";
import { createCredentials } from "@cmtx/storage";
import { createAdapter } from "@cmtx/storage/adapters/factory";
import type { ConflictResolutionStrategy } from "@cmtx/asset/upload";
import { publishAndReplaceFile } from "@cmtx/rule-engine/node";
import type { Argv, CommandModule } from "yargs";
import type { UploadCommandOptions } from "../../types/cli.js";
import { formatError, formatInfo, formatSuccess, formatWarning } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";
import { getClipboardReader } from "../../clipboard-reader.js";

export const command = "upload [filePath]";
export const description = "上传本地图片或剪切板图片到对象存储";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("filePath", {
            description: "Markdown 文件路径（--files/--from-clipboard 模式下可选）",
            type: "string",
        })
        .option("files", {
            description: "直接上传的图片文件路径列表，支持多个文件",
            type: "string",
            array: true,
        })
        .option("from-clipboard", {
            description: "从系统剪切板上传图片",
            type: "boolean",
        })
        .option("target", {
            description: "存储池名称（对应 cmtx.config.yaml 中的 storages 配置）",
            type: "string",
        })
        .option("config", {
            alias: "c",
            description: "配置文件路径",
            type: "string",
        })
        .option("provider", {
            alias: "p",
            description: "云存储提供商 (aliyun-oss | tencent-cos)",
            type: "string",
            choices: ["aliyun-oss", "tencent-cos"],
        })
        .option("region", {
            description: "存储区域，如 oss-cn-hangzhou",
            type: "string",
        })
        .option("bucket", {
            description: "存储桶名称",
            type: "string",
        })
        .option("prefix", {
            description: "远程路径前缀，例如 blog/images",
            type: "string",
        })
        .option("conflict-strategy", {
            description: "远程文件冲突处理策略 (skip:保留远程 | overwrite:覆盖为本地)",
            type: "string",
            choices: ["skip", "overwrite"],
        })
        .option("verbose", {
            alias: "v",
            description: "详细输出",
            type: "boolean",
            default: false,
        })
        .check((argv) => {
            const hasFiles = !!argv.files && (argv.files as string[]).length > 0;
            const hasClipboard = !!argv.fromClipboard;
            const hasFilepath = !!argv.filePath;

            const modes = [hasFiles, hasClipboard, hasFilepath].filter(Boolean).length;
            if (modes > 1) {
                throw new Error(
                    "模式互斥：请指定 Markdown 文件路径、--files 或 --from-clipboard 之一，不可同时使用。",
                );
            }
            if (modes === 0) {
                throw new Error(
                    "请指定 Markdown 文件路径、--files <paths> 或 --from-clipboard 之一。",
                );
            }
            return true;
        });
}

function resolveConflictStrategy(value?: "skip" | "overwrite"): ConflictResolutionStrategy {
    if (!value) return { type: "skip-all" };
    return value === "overwrite" ? { type: "replace-all" } : { type: "skip-all" };
}

function getDefaultNamingTemplate(): string {
    return "{name}_{hash}{ext}";
}

type UploadMode = "markdown" | "files" | "clipboard";

function detectMode(argv: UploadCommandOptions): UploadMode {
    if (argv.fromClipboard) return "clipboard";
    if (argv.files && argv.files.length > 0) return "files";
    return "markdown";
}

interface UploadResolvedConfig {
    adapter: StorageAdapter;
    provider: CloudCredentials["provider"];
    prefix: string;
    namingTemplate: string;
    conflictStrategy: ConflictResolutionStrategy;
}

async function resolveStorageOrFallback(
    argv: UploadCommandOptions,
    logger: ReturnType<typeof createLogger>,
): Promise<UploadResolvedConfig> {
    const configLoader = new ConfigLoader();
    let cliConfig: CmtxConfig | undefined;

    if (argv.config) {
        cliConfig = await configLoader.loadFromFile(argv.config);
    } else {
        const defaultConfigPath = await configLoader.findDefaultConfig();
        if (defaultConfigPath) {
            cliConfig = await configLoader.loadFromFile(defaultConfigPath);
        }
    }

    if (cliConfig) {
        const storageId =
            argv.target || (cliConfig.rules?.["upload-images"]?.useStorage as string) || "default";
        const resolved: ResolvedStorage = await configLoader.resolveStorageAdapter(
            cliConfig,
            storageId,
        );
        return {
            adapter: resolved.adapter,
            provider: resolved.credentials.provider,
            prefix: argv.prefix || resolved.prefix,
            namingTemplate: resolved.namingTemplate,
            conflictStrategy: resolveConflictStrategy(argv.conflictStrategy) ||
                resolved.conflictStrategy || { type: "skip-all" },
        };
    }

    if (!argv.provider) {
        throw new Error(
            "未找到配置文件，请提供 cmtx.config.yaml(--config) 或指定 --provider。\n" +
                "示例：cmtx image upload --provider aliyun-oss --region oss-cn-hangzhou --bucket my-bucket",
        );
    }

    const credentials = createCredentials(argv.provider, {
        region: argv.region,
        bucket: argv.bucket,
    });
    const adapter = await createAdapter(credentials);

    return {
        adapter,
        provider: argv.provider,
        prefix: argv.prefix || "",
        namingTemplate: getDefaultNamingTemplate(),
        conflictStrategy: resolveConflictStrategy(argv.conflictStrategy),
    };
}

function loadCompressConfig(cliConfig?: CmtxConfig): CompressImageOptions | undefined {
    if (!cliConfig) return undefined;
    const compressConfig = (cliConfig.rules?.["compress-image"] ?? {}) as Record<string, unknown>;
    if (!compressConfig || compressConfig.enabled === false) return undefined;
    return {
        quality: compressConfig.quality as number | undefined,
        format: compressConfig.format as CompressImageOptions["format"] | undefined,
        preserveMetadata: compressConfig.preserveMetadata as boolean | undefined,
    };
}

export async function handler(options: UploadCommandOptions): Promise<void> {
    const logger = createLogger(options.verbose);

    try {
        const mode = detectMode(options);

        const { adapter, provider, prefix, namingTemplate, conflictStrategy } =
            await resolveStorageOrFallback(options, logger);
        logger.info(`使用云存储：${provider}`);

        const modeConfig: ModeConfig = {
            adapter,
            provider,
            namingTemplate,
            prefix,
            conflictStrategy,
        };
        if (mode === "markdown") {
            await handleMarkdownMode(options, logger, modeConfig);
        } else if (mode === "files") {
            await handleFilesMode(options, logger, modeConfig);
        } else {
            await handleClipboardMode(options, logger, modeConfig);
        }
    } catch (error) {
        const message = error instanceof Error ? error : new Error(String(error));
        console.error(formatError(message));
        process.exit(1);
    }
}

interface ModeConfig {
    adapter: StorageAdapter;
    provider: CloudCredentials["provider"];
    namingTemplate: string;
    prefix: string;
    conflictStrategy: ConflictResolutionStrategy;
}

async function loadConfig(options: UploadCommandOptions): Promise<CmtxConfig | undefined> {
    const configLoader = new ConfigLoader();
    if (options.config) {
        return configLoader.loadFromFile(options.config);
    }
    const defaultConfigPath = await configLoader.findDefaultConfig();
    if (defaultConfigPath) {
        return configLoader.loadFromFile(defaultConfigPath);
    }
    return undefined;
}

async function handleMarkdownMode(
    options: UploadCommandOptions,
    logger: ReturnType<typeof createLogger>,
    config: ModeConfig,
): Promise<void> {
    if (!options.filePath) {
        throw new Error("Markdown 模式需要提供文件路径参数");
    }
    const absolutePath = resolve(options.filePath);
    logger.info(`处理文件：${absolutePath}`);

    const cliConfig = await loadConfig(options);
    const compressImage = loadCompressConfig(cliConfig);

    logger.info(`发现本地图片，开始上传...`);
    const result = await publishAndReplaceFile(absolutePath, {
        adapter: config.adapter,
        namingTemplate: config.namingTemplate,
        prefix: config.prefix,
        conflictStrategy: config.conflictStrategy,
        compressImage,
    });

    const report = [
        `上传完成！`,
        `  修改：${result.modified ? "是" : "否"}`,
        `  上传：${result.succeeded}`,
    ];
    console.log(formatInfo(report.join("\n")));
}

async function handleFilesMode(
    options: UploadCommandOptions,
    logger: ReturnType<typeof createLogger>,
    config: ModeConfig,
): Promise<void> {
    const filePaths = (options.files || []).filter(Boolean);
    if (filePaths.length === 0) {
        throw new Error("--files 至少需要提供一个文件路径");
    }

    const invalidPaths: string[] = [];
    const validSources: { kind: "file"; absPath: string }[] = [];

    for (const fp of filePaths) {
        const absPath = resolve(fp);
        if (!existsSync(absPath)) {
            invalidPaths.push(fp);
            continue;
        }
        validSources.push({ kind: "file", absPath });
    }

    if (invalidPaths.length > 0) {
        throw new Error(`文件不存在：${invalidPaths.join(", ")}`);
    }

    logger.info(`上传 ${validSources.length} 个文件到 ${config.provider}...`);
    const cliConfig = await loadConfig(options);
    const compressImage = loadCompressConfig(cliConfig);

    const result = await batchUploadImages(validSources, {
        adapter: config.adapter,
        namingTemplate: config.namingTemplate,
        prefix: config.prefix,
        conflictStrategy: config.conflictStrategy,
        compressImage,
        logger,
    });

    await printUploadResults(result, logger);
}

async function handleClipboardMode(
    _options: UploadCommandOptions,
    logger: ReturnType<typeof createLogger>,
    config: ModeConfig,
): Promise<void> {
    let clipboardImage: Buffer;
    try {
        clipboardImage = getClipboardReader().readImage();
    } catch (e) {
        if (
            e instanceof Error &&
            (e.message.includes("Cannot find module") ||
                e.message.includes("Failed to load native binding"))
        ) {
            throw new Error(
                "剪切板功能不可用：当前环境不支持剪贴板操作（headless 环境）。\n" +
                    "请使用 --files 指定图片文件路径上传。",
            );
        }
        throw e;
    }

    if (!clipboardImage || clipboardImage.length === 0) {
        throw new Error("剪切板中未找到图片数据。请先复制一张图片到剪切板。");
    }

    logger.info(`从剪切板读取到图片 (${clipboardImage.length} bytes)，开始上传...`);

    const source = { kind: "buffer" as const, buffer: clipboardImage, ext: "png" };
    const result = await batchUploadImages([source], {
        adapter: config.adapter,
        namingTemplate: config.namingTemplate,
        prefix: config.prefix,
        conflictStrategy: config.conflictStrategy,
        logger,
    });

    await printUploadResults(result, logger);
}

async function printUploadResults(
    result: Awaited<ReturnType<typeof batchUploadImages>>,
    logger: ReturnType<typeof createLogger>,
): Promise<void> {
    const uploaded = result.uploaded;
    const skipped = result.skipped;
    const failed = result.failed;

    if (uploaded.length > 0) {
        const urls = uploaded.map((item) => item.cloudUrl).filter(Boolean);
        const reportLines: string[] = [`上传成功 ${uploaded.length} 张图片：`];
        for (const item of uploaded) {
            reportLines.push(`  ${item.cloudUrl}`);
        }
        const report = reportLines.join("\n");
        console.log(formatSuccess(report));

        if (urls.length > 0) {
            try {
                const { default: clipboardy } = await import("clipboardy");
                const lastUrl = urls[urls.length - 1];
                clipboardy.writeSync(lastUrl);
                logger.info(
                    `已将 ${urls.length > 1 ? "最后一张图片 " : ""}URL 复制到系统剪切板：${lastUrl}`,
                );
            } catch {
                console.warn(formatWarning("无法写入系统剪切板（当前环境可能无剪切板）"));
            }
        }
    }

    if (skipped.length > 0) {
        console.log(formatInfo(`跳过的图片：${skipped.length} 张（已存在）`));
        for (const item of skipped) {
            console.log(`  ${item.cloudUrl}`);
        }
    }

    if (failed.length > 0) {
        for (const item of failed) {
            const src = item.source.kind === "file" ? item.source.absPath : "clipboard";
            console.error(formatError(`上传失败：${src} — ${item.error}`));
        }
    }
}

const uploadModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as UploadCommandOptions),
};

export default uploadModule;
