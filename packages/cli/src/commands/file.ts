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

import type { Argv, CommandModule } from "yargs";
import uploadCmd from "./file/upload.js";

export const command = "file <command>";
export const description = "文件引用管理命令";

export function builder(yargs: Argv): Argv {
    return yargs
        .command(uploadCmd)
        .demandCommand(1, "请提供 file 子命令，运行 cmtx file --help 查看帮助")
        .strictCommands();
}

export function handler(): void {}

const fileModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: () => handler(),
};

export default fileModule;
