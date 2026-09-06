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

import OSS from "ali-oss";
import { AliyunOSSAdapter } from "./adapters/ali-oss.js";

export interface BundleUploadOptions {
    /** OSS region, e.g. "oss-cn-hangzhou" */
    region: string;
    /** Bucket, e.g. "cc01cc-ew" */
    bucket: string;
    accessKeyId: string;
    accessKeySecret: string;
    /** Optional custom endpoint for internal network, e.g. "https://cc01cc-ew.oss-cn-hangzhou-internal.aliyuncs.com" */
    endpoint?: string;
    /** Key prefix inside bucket, default "bundles/" */
    keyPrefix?: string;
}

export interface BundleUploadResult {
    /** OSS key (locator) — the only value EW needs (bucket is pinned server-side) */
    key: string;
    /** Full HTTPS URL (for logging) */
    url: string;
}

/**
 * 上传 bundle zip 到 OSS，返回 locator key。
 * 中性上传目标抽象：调用方只需关心 key，bucket 由服务端 pin。
 */
export async function uploadBundle(
    localZipPath: string,
    opts: BundleUploadOptions,
    explicitKey?: string,
): Promise<BundleUploadResult> {
    const key =
        explicitKey ??
        `${opts.keyPrefix ?? "bundles/"}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`;

    const clientOpts: OSS.Options = {
        region: opts.region,
        accessKeyId: opts.accessKeyId,
        accessKeySecret: opts.accessKeySecret,
        bucket: opts.bucket,
        // ali-oss uses `endpoint` to override region endpoint (must be full URL)
        ...(opts.endpoint ? { endpoint: opts.endpoint } : {}),
    } as OSS.Options;

    const client = new OSS(clientOpts);
    const adapter = new AliyunOSSAdapter(client);
    const result = await adapter.upload(localZipPath, key);
    return { key, url: result.url };
}
