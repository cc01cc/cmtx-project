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
 * image 命令组 - 图片管理命令集合
 *
 * 用法：cmtx image <command> [options]
 */

import type { Argv, CommandModule } from "yargs";

import cleanupCmd from "./image/cleanup.js";
import compressCmd from "./image/compress.js";
import copyCmd from "./image/copy.js";
import deleteCmd from "./image/delete.js";
import downloadCmd from "./image/download.js";
import moveCmd from "./image/move.js";
import presignCmd from "./image/presign.js";
import resizeCmd from "./image/resize.js";
import uploadCmd from "./image/upload.js";

export const command = "image <command>";
export const description = "图片管理命令";

export function builder(yargs: Argv): Argv {
    return yargs
        .command(cleanupCmd)
        .command(compressCmd)
        .command(copyCmd)
        .command(deleteCmd)
        .command(downloadCmd)
        .command(moveCmd)
        .command(presignCmd)
        .command(resizeCmd)
        .command(uploadCmd)
        .demandCommand(1, "请提供 image 子命令，运行 cmtx image --help 查看帮助")
        .strictCommands();
}

export function handler(): void {
    // 空 handler，子命令消费
}

const imageModule: CommandModule = {
    command,
    describe: description,
    builder,
    handler: () => handler(),
};

export default imageModule;
