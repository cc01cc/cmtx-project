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

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import type { ImageMatch, Logger, ReplacementOp } from "@cmtx/core";
import { applyReplacementOps } from "@cmtx/core";
import type { StorageAdapter } from "@cmtx/storage";
import { renderTemplate } from "@cmtx/template";
import { compressBuffer } from "../compress/compress-service.js";
import type { CompressImageOptions } from "../compress/types.js";
import { createContext } from "./template-renderer.js";
import { generateNameAndRemotePath } from "./naming-handler.js";
import { type UploadSource, StorageUploadStrategy } from "./strategies.js";
import type { ReplaceConfig } from "./types.js";

export type BatchConflictStrategy = { type: "skip-all" } | { type: "replace-all" };

export interface BatchUploadConfig {
    adapter: StorageAdapter;
    namingTemplate?: string;
    prefix?: string;
    conflictStrategy?: BatchConflictStrategy;
    compressImage?: CompressImageOptions;
    logger?: Logger;
}

export interface BatchUploadResultItem {
    cloudUrl: string;
    remotePath: string;
    name: string;
    variables: Record<string, string>;
    action: "uploaded" | "skipped" | "replaced";
}

export interface BatchUploadResult {
    lookup(source: UploadSource): BatchUploadResultItem | undefined;
    uploaded: BatchUploadResultItem[];
    skipped: BatchUploadResultItem[];
    failed: { source: UploadSource; error: string }[];
}

/**
 * 渲染替换文本 — 将上传后的云端 URL 渲染为 markdown/HTML 图片语法。
 * 从 pipeline.ts 的 createDefaultReplacementText 提取。
 */
export function renderReplacementText(
    image: ImageMatch,
    cloudResult: { cloudUrl: string; variables: Record<string, string> },
    replaceOptions?: { fields: Record<string, string>; context?: Record<string, string> },
    imageFormat?: "markdown" | "html",
): string {
    const rctx = createContext(image.raw, {
        cloudUrl: cloudResult.cloudUrl,
        cloudSrc: cloudResult.cloudUrl,
        originalSrc: image.src,
        originalAlt: image.alt,
        originalTitle: image.title,
        ...cloudResult.variables,
        ...replaceOptions?.context,
    });

    const fields = replaceOptions?.fields ?? { src: "{cloudSrc}" };
    const newSrc = fields.src
        ? renderTemplate(fields.src, rctx, { emptyString: "preserve" })
        : cloudResult.cloudUrl;
    const newAlt = fields.alt
        ? renderTemplate(fields.alt, rctx, { emptyString: "preserve" })
        : image.alt;
    const newTitle = fields.title
        ? renderTemplate(fields.title, rctx, { emptyString: "preserve" })
        : image.title;

    const fmt = imageFormat ?? image.syntax ?? "markdown";
    if (fmt === "html") {
        let tag = `<img src="${newSrc}" alt="${newAlt}"`;
        if (newTitle) tag += ` title="${newTitle}"`;
        if (image.width) tag += ` width="${image.width}"`;
        if (image.height) tag += ` height="${image.height}"`;
        tag += ">";
        return tag;
    }
    return newTitle ? `![${newAlt}](${newSrc} "${newTitle}")` : `![${newAlt}](${newSrc})`;
}

function getDedupKey(source: UploadSource): string {
    if (source.kind === "file") {
        return source.absPath;
    }
    return createHash("md5").update(source.buffer).digest("hex");
}

async function checkFileExists(adapter: StorageAdapter, remotePath: string): Promise<boolean> {
    if (adapter.exists) {
        return await adapter.exists(remotePath);
    }
    return false;
}

/**
 * 上传单张图片到云端。
 * 内部函数，被 batchUploadImages 和 pipeline.ts 的 processMatchEntry 共用。
 * @internal 非公开导出
 */
export async function uploadSingleImage(
    source: UploadSource,
    src: string,
    namingConfig: { adapter: StorageAdapter; namingTemplate?: string },
    prefix: string,
    conflictStrategy?: BatchConflictStrategy,
    logger?: Logger,
): Promise<BatchUploadResultItem> {
    const remoteInfo = await generateNameAndRemotePath(
        {
            type: "local",
            match: { type: "local", alt: "", src, raw: "", syntax: "md", refType: "image" },
            filePath: "",
            absPath: source.kind === "file" ? source.absPath : "",
        },
        namingConfig,
        prefix,
        logger,
    );

    const adapter = namingConfig.adapter;
    const fileExists = await checkFileExists(adapter, remoteInfo.remotePath);
    const remoteUrl = adapter.buildUrl
        ? adapter.buildUrl(remoteInfo.remotePath)
        : `https://<storage-domain>/${remoteInfo.remotePath}`;

    if (fileExists) {
        if (conflictStrategy?.type === "replace-all") {
            const strategy = new StorageUploadStrategy(adapter);
            const upload = await strategy.upload(source, remoteInfo.remotePath);
            logger?.info(`[Upload] Replaced: ${remoteInfo.remotePath}`);
            return {
                name: remoteInfo.name,
                remotePath: remoteInfo.remotePath,
                cloudUrl: upload.url,
                variables: remoteInfo.nameTemplateVariables,
                action: "replaced",
            };
        }
        logger?.info(`[Upload] File already exists, skipping: ${remoteInfo.remotePath}`);
        return {
            name: remoteInfo.name,
            remotePath: remoteInfo.remotePath,
            cloudUrl: remoteUrl,
            variables: remoteInfo.nameTemplateVariables,
            action: "skipped",
        };
    }

    const strategy = new StorageUploadStrategy(adapter);
    const upload = await strategy.upload(source, remoteInfo.remotePath, {
        contentType: source.kind === "buffer" ? `image/${source.ext.replace(".", "")}` : undefined,
    });

    logger?.info(`[Upload] Uploaded: ${remoteInfo.remotePath}`);
    return {
        name: remoteInfo.name,
        remotePath: remoteInfo.remotePath,
        cloudUrl: upload.url,
        variables: remoteInfo.nameTemplateVariables,
        action: "uploaded",
    };
}

export async function batchUploadImages(
    sources: UploadSource[],
    config: BatchUploadConfig,
): Promise<BatchUploadResult> {
    const results = new Map<string, BatchUploadResultItem>();
    const failedItems: BatchUploadResult["failed"] = [];

    for (let source of sources) {
        const dedupKey = getDedupKey(source);
        if (results.has(dedupKey)) {
            continue;
        }

        try {
            if (config.compressImage) {
                try {
                    if (source.kind === "buffer") {
                        const compressed = await compressBuffer(
                            source.buffer,
                            config.compressImage,
                        );
                        if (compressed.length < source.buffer.length) {
                            source = { ...source, buffer: compressed };
                        }
                    } else if (source.kind === "file") {
                        const fileBuffer = await readFile(source.absPath);
                        const compressed = await compressBuffer(fileBuffer, config.compressImage);
                        if (compressed.length < fileBuffer.length) {
                            await writeFile(source.absPath, compressed);
                        }
                    }
                } catch (compressError) {
                    const msg =
                        compressError instanceof Error
                            ? compressError.message
                            : String(compressError);
                    config.logger?.warn(`[Upload] 压缩失败，使用原图: ${msg}`);
                }
            }
            const src = source.kind === "file" ? source.absPath : "";
            const result = await uploadSingleImage(
                source,
                src,
                { adapter: config.adapter, namingTemplate: config.namingTemplate },
                config.prefix ?? "",
                config.conflictStrategy,
                config.logger,
            );
            results.set(dedupKey, result);
        } catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            config.logger?.error(`[BatchUpload] Failed to upload: ${err.message}`);
            failedItems.push({ source, error: err.message });
        }
    }

    return {
        lookup: (source: UploadSource) => results.get(getDedupKey(source)),
        uploaded: [...results.values()].filter((r) => r.action !== "skipped"),
        skipped: [...results.values()].filter((r) => r.action === "skipped"),
        failed: failedItems,
    };
}
