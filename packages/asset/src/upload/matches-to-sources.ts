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
import type { FileRef } from "@cmtx/core";
import { isWebSource } from "@cmtx/core";
import type { UploadSource } from "./strategies.js";

/**
 * 将 FileRef[] 从 markdown 解析结果转换为可供 batchUploadFiles 使用的 UploadSource[]。
 * 纯函数，不包含文件 I/O。
 * 接受 FileRef[]（ImageMatch[] 是其子类型，兼容）。
 */
export function matchesToSources(matches: FileRef[], baseDir: string): UploadSource[] {
    const sources: UploadSource[] = [];

    for (const match of matches) {
        const dataPrefix = match.src.startsWith("data:");
        if (dataPrefix) {
            const dataUriRegex = /data:([^;]+)?(?:;base64)?,(.+)/;
            const base64Match = dataUriRegex.exec(match.src);
            if (base64Match) {
                const ext = base64Match[1] ? `.${base64Match[1].split("/").pop()}` : ".bin";
                sources.push({
                    kind: "buffer",
                    buffer: Buffer.from(base64Match[2] || "", "base64"),
                    ext,
                });
            }
            continue;
        }

        if (isWebSource(match.src)) {
            continue;
        }

        const absPath = isAbsolute(match.src) ? resolve(match.src) : resolve(baseDir, match.src);

        sources.push({ kind: "file", absPath });
    }

    return sources;
}
