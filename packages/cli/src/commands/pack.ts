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
import { pack } from "@cmtx/asset/pack";
import type { Argv, CommandModule } from "yargs";
import { formatError, formatInfo, formatSuccess } from "../utils/formatter.js";

export const command = "pack <input>";
export const describe = "将 Markdown 文件及其本地资产打包为 zip";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("input", {
            description: "Markdown 文件路径",
            type: "string",
            demandOption: true,
        })
        .option("output", {
            alias: "o",
            description: "输出 zip 路径（默认 <basename>.zip）",
            type: "string",
        })
        .option("strip-frontmatter", {
            description: "打包时移除 YAML frontmatter",
            type: "boolean",
            default: false,
        });
}

export async function handler(argv: Record<string, unknown>): Promise<void> {
    const input = resolve(argv.input as string);
    const outputPath = argv.output ? resolve(argv.output as string) : undefined;

    try {
        console.log(formatInfo(`正在打包: ${input}`));
        const result = await pack(input, {
            outputPath,
            keepFrontmatter: !(argv.stripFrontmatter as boolean),
        });

        console.log(formatSuccess(`打包完成: ${result.zipPath}`));
        console.log(formatInfo(`  主文档: ${result.manifest.main}`));
        console.log(formatInfo(`  资产数: ${result.assetCount}`));
        console.log(formatInfo(`  总大小: ${(result.totalSize / 1024).toFixed(1)} KB`));
    } catch (err) {
        console.error(formatError(`打包失败: ${err instanceof Error ? err.message : String(err)}`));
        process.exitCode = 1;
    }
}

const packModule: CommandModule = {
    command,
    describe,
    builder,
    handler: handler as (argv: Record<string, unknown>) => void,
};

export default packModule;
