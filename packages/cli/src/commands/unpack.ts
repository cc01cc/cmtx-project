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

import { resolve } from "node:path";
import { unpack } from "@cmtx/asset/pack";
import type { Argv, CommandModule } from "yargs";
import { formatError, formatInfo, formatSuccess } from "../utils/formatter.js";

export const command = "unpack <input>";
export const describe = "将 zip 包解包到指定目录";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("input", {
            description: "zip 文件路径",
            type: "string",
            demandOption: true,
        })
        .option("output-dir", {
            alias: "o",
            description: "解包目标目录（默认当前目录）",
            type: "string",
            default: ".",
        })
        .option("overwrite", {
            description: "覆盖已存在的文件",
            type: "boolean",
            default: false,
        });
}

export async function handler(argv: Record<string, unknown>): Promise<void> {
    const input = resolve(argv.input as string);
    const outputDir = resolve(argv.outputDir as string);

    try {
        console.log(formatInfo(`正在解包: ${input}`));
        const result = await unpack(input, {
            outputDir,
            overwrite: argv.overwrite as boolean,
        });

        console.log(formatSuccess(`解包完成`));
        console.log(formatInfo(`  主文档: ${result.mainPath}`));
        console.log(formatInfo(`  资产数: ${result.assetPaths.length}`));
        console.log(formatInfo(`  版本: ${result.manifest.version}`));
    } catch (err) {
        console.error(formatError(`解包失败: ${err instanceof Error ? err.message : String(err)}`));
        process.exitCode = 1;
    }
}

const unpackModule: CommandModule = {
    command,
    describe,
    builder,
    handler: handler as (argv: Record<string, unknown>) => void,
};

export default unpackModule;
