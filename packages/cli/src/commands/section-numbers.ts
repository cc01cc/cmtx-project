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
 * section-numbers 命令组 - 章节编号管理命令集合
 *
 * 用法：cmtx section-numbers <command> [options]
 */

import type { Argv, CommandModule } from "yargs";

import addCmd from "./section-numbers/add.js";
import removeCmd from "./section-numbers/remove.js";

export const command = "section-numbers <command>";
export const description = "章节编号管理（添加/移除）";

export function builder(yargs: Argv): Argv {
    return yargs
        .command(addCmd)
        .command(removeCmd)
        .demandCommand(
            1,
            "请提供 section-numbers 子命令，运行 cmtx section-numbers --help 查看帮助",
        )
        .strictCommands();
}

export function handler(): void {
    // 空 handler，子命令消费
}

const sectionNumbersModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: () => handler(),
};

export default sectionNumbersModule;
