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
 * analyze 命令组 - 资源分析命令集合
 *
 * 用法：cmtx analyze <command> [options]
 */

import type { Argv, CommandModule } from "yargs";

import checkUrlCmd from "./analyze/check-url.js";
import imagesCmd from "./analyze/images.js";
import linksCmd from "./analyze/links.js";

export const command = "analyze <command>";
export const description = "资源分析命令";

export function builder(yargs: Argv): Argv {
    return yargs
        .command(imagesCmd)
        .command(linksCmd)
        .command(checkUrlCmd)
        .demandCommand(1, "请提供 analyze 子命令，运行 cmtx analyze --help 查看帮助")
        .strictCommands();
}

export function handler(): void {
    // 空 handler，子命令消费
}

const analyzeModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: () => handler(),
};

export default analyzeModule;
