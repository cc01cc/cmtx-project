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
 * 主 CLI 程序
 */

import yargs from "yargs";
import { hideBin } from "yargs/helpers";

// 命令模块
import analyzeCmd from "./commands/analyze.js";
import configCmd from "./commands/config.js";
import formatCmd from "./commands/format.js";
import fileCmd from "./commands/file.js";
import imageCmd from "./commands/image.js";
import packCmd from "./commands/pack.js";
import publishCmd from "./commands/publish.js";
import sectionNumbersCmd from "./commands/section-numbers.js";
import unpackCmd from "./commands/unpack.js";
import bundleCmd from "./commands/bundle.js";

export const cli = yargs(hideBin(process.argv))
    .scriptName("cmtx")
    .usage("$0 <command> [options]")
    .command(analyzeCmd)
    .command(configCmd)
    .command(fileCmd)
    .command(formatCmd)
    .command(imageCmd)
    .command(packCmd)
    .command(publishCmd)
    .command(sectionNumbersCmd)
    .command(unpackCmd)
    .command(bundleCmd as never)
    .demandCommand(1, "请提供一个命令，运行 cmtx --help 查看帮助")
    .strictCommands()
    .recommendCommands()
    .help()
    .alias("h", "help");
