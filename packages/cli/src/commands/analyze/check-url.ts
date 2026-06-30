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
import { checkLinks } from "@cmtx/asset";
import type { Argv, CommandModule } from "yargs";
import type { CheckUrlCommandOptions } from "../../types/cli.js";
import { formatError, formatLinksResult } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

export const command = "check-url <url>";
export const description = "检测单个 URL 的可访问性";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("url", {
            description: "要检测的 URL",
            type: "string",
        })
        .option("output", {
            alias: "o",
            description: "输出格式 (json|table|plain)",
            choices: ["json", "table", "plain"],
            default: "table",
            type: "string",
        })
        .option("timeout", {
            alias: "t",
            description: "请求超时（毫秒）",
            type: "number",
            default: 5000,
        })
        .option("strict", {
            description: "严格模式：URL 不可访问时退出码为 1",
            type: "boolean",
            default: false,
        });
}

export async function handler(options: CheckUrlCommandOptions): Promise<void> {
    try {
        const logger = createLogger(options.verbose, options.quiet);

        const url = options.url;

        // 基本 URL 格式校验
        try {
            new URL(url);
        } catch {
            console.error(`错误：无效的 URL 格式 — ${url}`);
            process.exit(1);
        }

        logger.info(`检测 URL: ${url}`);
        const result = await checkLinks(url, process.cwd(), {
            timeout: options.timeout,
        });

        console.log(
            formatLinksResult(result, (options.output ?? "table") as "json" | "table" | "plain"),
        );

        if (options.strict && result.remoteNotFoundCount + result.remoteFailedCount > 0) {
            process.exit(1);
        }
    } catch (error) {
        const message = error instanceof Error ? error : String(error);
        console.error(formatError(message));
        process.exit(1);
    }
}

const checkUrlModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args as unknown as CheckUrlCommandOptions),
};

export default checkUrlModule;
