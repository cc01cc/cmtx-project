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

import { isAbsolute, resolve } from "node:path";

/**
 * 解析基础目录
 *
 * @internal
 * 封装 path.isAbsolute + path.resolve，用户应直接使用 Node path API。
 * CMTX 内部使用，从 config 配置和 app 默认值中解析绝对路径。
 */
export function resolveBaseDirectory(
    configBaseDir: string | undefined,
    appDefaultDir: string,
): string {
    if (!configBaseDir) {
        return appDefaultDir;
    }
    if (isAbsolute(configBaseDir)) {
        return resolve(configBaseDir);
    }
    return resolve(appDefaultDir, configBaseDir);
}
