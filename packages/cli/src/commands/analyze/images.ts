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
import { resolve } from "node:path";
import { FileService } from "@cmtx/asset/file";
import type { AnalyzeOptions } from "@cmtx/asset/file";
import type { Argv, CommandModule } from "yargs";
import type { AnalyzeCommandOptions } from "../../types/cli.js";
import { formatAnalyzeResult, formatError } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

export const command = "images <searchDir>";
export const description = "扫描并分析目录中的所有图片";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("searchDir", {
            description: "搜索目录",
            type: "string",
        })
        .option("depth", {
            alias: "d",
            description: "递归深度 (all | 0-N)",
            type: "number",
        })
        .option("extensions", {
            alias: "e",
            description: "扫描的图片扩展名，逗号分隔（默认: png,jpg,jpeg,gif,svg,webp）",
            type: "string",
        })
        .option("maxSize", {
            alias: "m",
            description: "最大文件大小（字节）",
            type: "number",
        })
        .option("output", {
            alias: "o",
            description: "输出格式 (json|table|plain)",
            choices: ["json", "table", "plain"],
            default: "table",
            type: "string",
        });
}

export async function handler(options: AnalyzeCommandOptions): Promise<void> {
    try {
        const logger = createLogger(options.verbose, options.quiet);
        const fileService = new FileService();

        const searchDir = resolve(options.searchDir);
        logger.info(`扫描目录: ${searchDir}`);

        const result = await fileService.analyzeDirectory(searchDir);

        console.log(
            formatAnalyzeResult(result, (options.output ?? "table") as "json" | "table" | "plain"),
        );
    } catch (error) {
        const message = error instanceof Error ? error : String(error);
        console.error(formatError(message));
        process.exit(1);
    }
}

const imagesModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as AnalyzeCommandOptions),
};

export default imagesModule;
