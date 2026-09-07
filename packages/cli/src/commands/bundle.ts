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
import OSS from "ali-oss";
import { AliyunOSSAdapter } from "@cmtx/storage/adapters/ali-oss";
import type { Argv, CommandModule } from "yargs";
import { formatError, formatInfo, formatSuccess } from "../utils/formatter.js";

async function uploadBundleLocal(
    localZipPath: string,
    opts: {
        region: string;
        bucket: string;
        accessKeyId: string;
        accessKeySecret: string;
        endpoint?: string;
    },
    explicitKey?: string,
): Promise<{ key: string; url: string }> {
    const key =
        explicitKey ?? `bundles/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`;
    const client = new OSS({
        region: opts.region,
        accessKeyId: opts.accessKeyId,
        accessKeySecret: opts.accessKeySecret,
        bucket: opts.bucket,
        ...(opts.endpoint ? { endpoint: opts.endpoint } : {}),
    } as never);
    const adapter = new AliyunOSSAdapter(client as never);
    const result = await adapter.upload(localZipPath, key);
    return { key, url: result.url };
}

export const command = "bundle";
export const describe = "Bundle 打包与上传（OSS 中性目标，V1 仅图片白名单）";

export function builder(yargs: Argv): Argv {
    return yargs
        .command(
            "pack <input>",
            "将 Markdown 打包为 article.zip（含 index.md + .manifest.yaml + assets/）",
            (y) =>
                y
                    .positional("input", {
                        description: "Markdown 文件路径",
                        type: "string",
                        demandOption: true,
                    })
                    .option("output", { alias: "o", description: "输出 zip 路径", type: "string" })
                    .option("strip-frontmatter", {
                        description: "移除 frontmatter",
                        type: "boolean",
                        default: false,
                    }),
            async (argv: Record<string, unknown>) => {
                const input = resolve(argv.input as string);
                const outputPath = argv.output ? resolve(argv.output as string) : undefined;
                try {
                    console.log(formatInfo(`正在打包: ${input}`));
                    const result = await pack(input, {
                        outputPath,
                        keepFrontmatter: !(argv.stripFrontmatter as boolean),
                    });
                    const m = result.manifest as unknown as {
                        mainSha256?: string;
                        mainSize?: number;
                        main: string;
                    };
                    console.log(formatSuccess(`打包完成: ${result.zipPath}`));
                    console.log(
                        formatInfo(
                            `  主文档: ${m.main} (sha256:${m.mainSha256?.slice(0, 12) ?? "n/a"}..., ${m.mainSize ?? "?"} B)`,
                        ),
                    );
                    console.log(formatInfo(`  资产数: ${result.assetCount}`));
                    console.log(formatInfo(`  总大小: ${(result.totalSize / 1024).toFixed(1)} KB`));
                } catch (err) {
                    console.error(
                        formatError(
                            `打包失败: ${err instanceof Error ? err.message : String(err)}`,
                        ),
                    );
                    process.exitCode = 1;
                }
            },
        )
        .command(
            "upload <input>",
            "上传 bundle zip 到 OSS（cc01cc-ew），输出 locator key（EW 粘贴用）",
            (y) =>
                y
                    .positional("input", {
                        description: "zip 文件路径（bundle pack 产物）",
                        type: "string",
                        demandOption: true,
                    })
                    .option("key", {
                        description: "自定义 OSS key（如 bundles/my.zip），默认自动生成",
                        type: "string",
                    })
                    .option("region", {
                        description: "OSS region",
                        type: "string",
                        default: "oss-cn-hangzhou",
                    })
                    .option("bucket", {
                        description: "OSS bucket",
                        type: "string",
                        default: "cc01cc-ew",
                    })
                    .option("endpoint", {
                        description:
                            "OSS 内网 endpoint（如 https://cc01cc-ew.oss-cn-hangzhou-internal.aliyuncs.com）",
                        type: "string",
                    }),
            async (argv: Record<string, unknown>) => {
                const input = resolve(argv.input as string);
                const explicitKey = argv.key as string | undefined;
                const region = (argv.region as string) ?? "oss-cn-hangzhou";
                const bucket = (argv.bucket as string) ?? "cc01cc-ew";
                const endpoint = argv.endpoint as string | undefined;

                const accessKeyId =
                    process.env.OSS_ACCESS_KEY_ID ?? process.env.ALIYUN_OSS_ACCESS_KEY_ID ?? "";
                const accessKeySecret =
                    process.env.OSS_ACCESS_KEY_SECRET ??
                    process.env.ALIYUN_OSS_ACCESS_KEY_SECRET ??
                    "";

                if (!accessKeyId || !accessKeySecret) {
                    console.error(
                        formatError(
                            "缺少 OSS 凭证：请设置 OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET（或 ALIYUN_*）环境变量",
                        ),
                    );
                    process.exitCode = 1;
                    return;
                }

                try {
                    console.log(
                        formatInfo(`正在上传: ${input} -> ${bucket}/${explicitKey ?? "(auto)"}`),
                    );
                    const result = await uploadBundleLocal(
                        input,
                        { region, bucket, accessKeyId, accessKeySecret, endpoint },
                        explicitKey,
                    );
                    console.log(formatSuccess(`上传完成`));
                    console.log(formatInfo(`  locator key: ${result.key}`));
                    console.log(formatInfo(`  url: ${result.url}`));
                    console.log(formatInfo(`  → 请复制 key 粘贴到 EW Admin「导入 Bundle」页`));
                } catch (err) {
                    console.error(
                        formatError(
                            `上传失败: ${err instanceof Error ? err.message : String(err)}`,
                        ),
                    );
                    process.exitCode = 1;
                }
            },
        )
        .demandCommand(1, "请提供子命令：bundle pack | bundle upload")
        .help();
}

const bundleModule: CommandModule = {
    command,
    describe,
    builder,
    handler: () => {},
};

export default bundleModule;
