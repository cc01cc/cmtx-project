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
 * resize 命令 - 调整 Markdown 中图片的尺寸
 *
 * 用法：cmtx image resize <filePath> [options]
 * 示例：cmtx image resize article.md --width 800
 *       cmtx image resize article.md --widths 360,480,640,800 --direction out
 */

import { resolve } from "node:path";
import type { Argv, CommandModule } from "yargs";
import { createRuleEngineContext } from "@cmtx/rule-engine";
import { FsFileAccessor } from "@cmtx/asset/file";
import { dirname } from "node:path";
import type { CmtxConfig } from "@cmtx/asset/config";
import { ConfigLoader } from "@cmtx/asset/config";
import { formatError, formatInfo } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

export const command = "resize <filePath>";
export const description = "调整 Markdown 中图片的尺寸（支持 OSS/COS 服务端缩放和客户端属性缩放）";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("filePath", {
            description: "Markdown 文件路径",
            type: "string",
        })
        .option("width", {
            alias: "w",
            description: "目标宽度（像素或百分比，如 400 或 60%）",
            type: "string",
        })
        .option("height", {
            description: "目标高度（像素或 auto）",
            type: "string",
        })
        .option("widths", {
            description: "可用宽度列表（逗号分隔，如 360,480,640,800）",
            type: "string",
        })
        .option("direction", {
            alias: "d",
            description: "缩放方向（in: 放大, out: 缩小）",
            type: "string",
            choices: ["in", "out"],
        })
        .option("domains", {
            description:
                '服务端缩放域名配置 JSON（如 [{"domain":"oss.cn","provider":"aliyun-oss"}]）',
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

interface ResizeCommandOptions {
    filePath: string;
    width?: string;
    height?: string;
    widths?: string;
    direction?: string;
    domains?: string;
    config?: string;
    verbose: boolean;
}

export async function handler(options: ResizeCommandOptions): Promise<void> {
    const logger = createLogger(options.verbose);

    try {
        const absolutePath = resolve(options.filePath);
        logger.info(`处理文件：${absolutePath}`);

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

        const resizeConfig = (cliConfig?.rules?.["resize-image"] ?? {}) as Record<string, unknown>;

        const widths = options.widths
            ? options.widths.split(",").map((w) => parseInt(w.trim(), 10))
            : ((resizeConfig.widths as number[] | undefined) ?? [360, 480, 640, 800, 960, 1200]);

        let domains = resizeConfig.domains as
            | Array<{ domain: string; provider?: string }>
            | undefined;
        if (options.domains) {
            try {
                domains = JSON.parse(options.domains);
            } catch {
                throw new Error(`--domains JSON 解析失败: ${options.domains}`);
            }
        }

        const { engine, registry } = createRuleEngineContext();
        const fileAccessor = new FsFileAccessor();
        const document = await fileAccessor.readText(absolutePath);

        const context = {
            document,
            filePath: absolutePath,
            baseDirectory: dirname(absolutePath),
            services: registry,
        };

        const ruleConfig: Record<string, unknown> = {
            resize: true,
            widths,
            domains,
        };
        if (options.width) ruleConfig.targetWidth = options.width;
        if (options.height) ruleConfig.targetHeight = options.height;
        if (options.direction) ruleConfig.direction = options.direction;

        const result = await engine.executeRule("resize-image", context, ruleConfig);

        if (result.modified) {
            await fileAccessor.writeText(absolutePath, result.content);
            console.log(formatInfo(`尺寸调整完成：${result.messages?.join("; ")}`));
        } else {
            console.log(formatInfo(`未修改：${result.messages?.join("; ") ?? "没有找到图片"}`));
        }
    } catch (error) {
        const message = error instanceof Error ? error : new Error(String(error));
        console.error(formatError(message));
        process.exit(1);
    }
}

const resizeModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as ResizeCommandOptions),
};

export default resizeModule;
