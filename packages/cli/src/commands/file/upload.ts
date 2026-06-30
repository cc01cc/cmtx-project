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

import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import type { CmtxConfig } from "@cmtx/asset/config";
import { ConfigLoader } from "@cmtx/asset/config";
import type { CloudCredentials, StorageAdapter } from "@cmtx/storage";
import { createCredentials } from "@cmtx/storage";
import { createAdapter } from "@cmtx/storage/adapters/factory";
import type { UploadService } from "@cmtx/asset";
import { filterFileRefs, isWebSource } from "@cmtx/core";
import { createUploadService } from "@cmtx/asset";
import type { ConflictResolutionStrategy } from "@cmtx/asset/upload";
import type { Argv, CommandModule } from "yargs";
import { formatError, formatInfo } from "../../utils/formatter.js";
import { createLogger } from "../../utils/logger.js";

export const command = "upload <filePath>";
export const description = "上传 Markdown 文件中的本地文件引用到对象存储并替换";

export function builder(yargs: Argv): Argv {
    return yargs
        .positional("filePath", {
            description: "Markdown 文件路径",
            type: "string",
        })
        .option("config", { alias: "c", description: "配置文件路径", type: "string" })
        .option("provider", {
            alias: "p",
            description: "云存储提供商",
            type: "string",
            choices: ["aliyun-oss", "tencent-cos"],
        })
        .option("region", { description: "存储区域", type: "string" })
        .option("bucket", { description: "存储桶名称", type: "string" })
        .option("prefix", { description: "远程路径前缀", type: "string" })
        .option("verbose", {
            alias: "v",
            description: "详细输出",
            type: "boolean",
            default: false,
        });
}

async function resolveAdapter(argv: Record<string, unknown>): Promise<StorageAdapter> {
    const configLoader = new ConfigLoader();
    let cliConfig: CmtxConfig | undefined;
    if (argv.config) {
        cliConfig = await configLoader.loadFromFile(argv.config as string);
    } else {
        const p = await configLoader.findDefaultConfig();
        if (p) cliConfig = await configLoader.loadFromFile(p);
    }
    if (cliConfig?.storages) {
        const sid = (cliConfig.rules?.["upload-images"]?.useStorage as string) || "default";
        const s = cliConfig.storages[sid];
        if (s) {
            const provider = (s.provider as CloudCredentials["provider"]) || "aliyun-oss";
            return createAdapter(createCredentials(provider, s.config || {}));
        }
    }
    const provider = (argv.provider as CloudCredentials["provider"]) || "aliyun-oss";
    return createAdapter(
        createCredentials(provider, {
            region: argv.region as string,
            bucket: argv.bucket as string,
        }),
    );
}

export async function handler(options: Record<string, unknown>): Promise<void> {
    const logger = createLogger(!!options.verbose);
    try {
        const absolutePath = resolve(options.filePath as string);
        const content = await readFile(absolutePath, "utf-8");
        const adapter = await resolveAdapter(options);
        const service = createUploadService({ adapter, logger: logger as any });

        const refs = filterFileRefs(content);
        const localRefs = refs.filter((r) => !isWebSource(r.src) && !r.src.startsWith("data:"));
        if (localRefs.length === 0) {
            console.log(formatInfo("没有本地文件引用需要上传"));
            return;
        }

        logger.info(`发现 ${localRefs.length} 个本地文件引用，开始上传...`);
        const result = await service.uploadRefsInDocument(
            content,
            resolve(options.filePath as string, ".."),
            { prefix: options.prefix as string },
        );

        if (result.succeeded > 0) {
            await writeFile(absolutePath, result.content, "utf-8");
        }

        const report = [
            `上传完成！`,
            `  上传：${result.succeeded}`,
            `  失败：${result.failed.length}`,
        ];
        console.log(formatInfo(report.join("\n")));
    } catch (error) {
        console.error(formatError(error instanceof Error ? error : new Error(String(error))));
        process.exit(1);
    }
}

const module: CommandModule = {
    command,
    describe: description,
    builder,
    handler: (args) => handler(args),
};
export default module;
