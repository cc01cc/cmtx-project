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

import path from "node:path";
import fs from "node:fs/promises";
import { DeleteService } from "@cmtx/asset";
import { FileService } from "@cmtx/asset/file";
import type { CloudCredentials } from "@cmtx/storage";
import type { InternalTransferConfig } from "@cmtx/asset/transfer";
import { createTransferManager, createUrlParser } from "@cmtx/asset/transfer";
import { createAdapter } from "@cmtx/storage/adapters/factory";
import { createCredentials } from "@cmtx/storage";
import { createRuleEngineAdapter } from "./rules/rule-adapter.js";
import { consoleLogger } from "@cmtx/core";

interface JsonRpcRequest {
    jsonrpc: "2.0";
    id?: number | string;
    method: string;
    params?: Record<string, unknown>;
}

interface JsonRpcResponse {
    jsonrpc: "2.0";
    id?: number | string;
    result?: Record<string, unknown>;
    error?: { code: number; message: string; data?: Record<string, unknown> };
}

function write(res: JsonRpcResponse): void {
    process.stdout.write(`${JSON.stringify(res)}\n`);
}

function error(
    id: JsonRpcRequest["id"],
    code: number,
    message: string,
    data?: Record<string, unknown>,
): void {
    write({ jsonrpc: "2.0", id, error: { code, message, data } });
}

export function getStringArg(args: Record<string, unknown>, key: string): string | undefined {
    const val = args[key];
    return typeof val === "string" ? val : undefined;
}

export function getNumberArg(args: Record<string, unknown>, key: string): number | undefined {
    const val = args[key];
    return typeof val === "number" ? val : undefined;
}

export function getBooleanArg(args: Record<string, unknown>, key: string): boolean {
    return args[key] === true;
}

export async function startServer(): Promise<void> {
    process.stdin.setEncoding("utf8");
    process.stdin.resume();

    const fileService = new FileService();

    write({
        jsonrpc: "2.0",
        result: {
            tools: [
                { name: "scan.analyze", description: "Scan local images and references" },
                {
                    name: "scan.fileRefs",
                    description: "Scan all file references in markdown files",
                },
                {
                    name: "file.upload",
                    description: "Upload local file references to cloud storage",
                },
                { name: "file.download", description: "Download remote file references to local" },
                { name: "file.delete", description: "Delete a file with reference check" },
                {
                    name: "upload.preview",
                    description: "Preview remote paths and changes (dry-run)",
                },
                { name: "upload.run", description: "Upload and replace references" },
                { name: "transfer.analyze", description: "Analyze remote images for transfer" },
                { name: "transfer.execute", description: "Execute remote image transfer" },
                { name: "transfer.preview", description: "Preview transfer changes" },
                {
                    name: "find.filesReferencingImage",
                    description: "List files referencing an image",
                },
                { name: "find.referenceDetails", description: "Get detailed reference locations" },
                {
                    name: "delete.image",
                    description: "Delete image with reference check. Use force=true to skip check.",
                },
                {
                    name: "cleanup.images",
                    description: "Clean up unreferenced images in a directory",
                },
            ],
        },
    });

    for await (const line of process.stdin) {
        let req: JsonRpcRequest;
        try {
            req = JSON.parse(line);
        } catch {
            error(undefined, 4400, "Invalid JSON");
            continue;
        }

        const { id, method, params = {} } = req;
        const toolName = getStringArg(params, "name");
        const args = (params.arguments as Record<string, unknown>) ?? params;

        try {
            if (method === "tools.call" || method === "call") {
                if (!toolName) {
                    error(id, 4400, "Missing tool name");
                    continue;
                }

                const projectRoot = getStringArg(args, "projectRoot") ?? process.cwd();

                switch (toolName) {
                    case "scan.analyze":
                        await handleScanAnalyze(id, args, fileService);
                        break;
                    case "upload.preview":
                        await handleUploadPreview(id, args, fileService);
                        break;
                    case "upload.run":
                        await handleUploadRun(id, args, fileService);
                        break;
                    case "find.filesReferencingImage":
                        await handleFindFilesReferencingImage(id, args, fileService);
                        break;
                    case "find.referenceDetails":
                        await handleFindReferenceDetails(id, args, fileService);
                        break;
                    case "transfer.analyze":
                        await handleTransferAnalyze(id, args, fileService);
                        break;
                    case "transfer.preview":
                        await handleTransferPreview(id, args, fileService);
                        break;
                    case "transfer.execute":
                        await handleTransferExecute(id, args, projectRoot);
                        break;
                    case "delete.image":
                        await handleDeleteImage(id, args, fileService);
                        break;
                    case "cleanup.images":
                        await handleCleanupImages(id, args);
                        break;
                    case "scan.fileRefs":
                        await handleScanFileRefs(id, args, fileService);
                        break;
                    case "file.upload":
                        await handleFileUpload(id, args);
                        break;
                    case "file.download":
                        await handleFileDownload(id, args);
                        break;
                    case "file.delete":
                        await handleFileDelete(id, args, fileService);
                        break;
                    default:
                        error(id, 4400, `Unknown tool: ${toolName}`);
                }
                continue;
            }

            error(id, 4400, `Unknown method: ${method}`);
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            error(id, 5000, msg);
        }
    }
}

async function handleScanFileRefs(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const searchDir = getStringArg(args, "searchDir") ?? process.cwd();
    try {
        const files = await fileService.scanDirectory(searchDir);
        const results: Array<{ file: string; refs: number }> = [];
        for (const f of files) {
            const content = await fs.readFile(f, "utf-8");
            const { parseFileRefs } = await import("@cmtx/core");
            const refs = parseFileRefs(content);
            if (refs.length > 0)
                results.push({ file: path.relative(searchDir, f), refs: refs.length });
        }
        write({ jsonrpc: "2.0", id, result: { files: results, total: results.length } });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        write({ jsonrpc: "2.0", id, error: { code: 4500, message: msg } });
    }
}

async function handleFileUpload(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    if (!filePath) {
        write({ jsonrpc: "2.0", id, error: { code: 4400, message: "Missing filePath" } });
        return;
    }
    try {
        const { createUploadService } = await import("@cmtx/asset");
        const { ConfigLoader } = await import("@cmtx/asset/config");

        const loader = new ConfigLoader();
        const config = await loader
            .findDefaultConfig()
            .then((p) => (p ? loader.loadFromFile(p) : null));
        let adapter;
        if (config?.storages) {
            const sid = (config.rules?.["upload-images"]?.useStorage as string) || "default";
            // 存储解析走统一入口（配置文件＋.env 已解析）
            adapter = (await loader.resolveStorageAdapter(config, sid)).adapter;
        }
        if (!adapter) {
            write({ jsonrpc: "2.0", id, error: { code: 4500, message: "No storage configured" } });
            return;
        }

        const content = await fs.readFile(filePath, "utf-8");
        const service = createUploadService({ adapter });
        const result = await service.uploadRefsInDocument(content, path.dirname(filePath));
        if (result.succeeded > 0) await fs.writeFile(filePath, result.content, "utf-8");

        write({
            jsonrpc: "2.0",
            id,
            result: { succeeded: result.succeeded, failed: result.failed.length },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        write({ jsonrpc: "2.0", id, error: { code: 4500, message: msg } });
    }
}

async function handleFileDownload(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    const outputDir = getStringArg(args, "outputDir") ?? "./downloads";
    if (!filePath) {
        write({ jsonrpc: "2.0", id, error: { code: 4400, message: "Missing filePath" } });
        return;
    }
    try {
        const { createDownloadService } = await import("@cmtx/asset");
        const content = await fs.readFile(filePath, "utf-8");
        const service = createDownloadService({});
        const result = await service.downloadRefs(content, outputDir);
        write({
            jsonrpc: "2.0",
            id,
            result: { succeeded: result.succeeded, failed: result.failed, skipped: result.skipped },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        write({ jsonrpc: "2.0", id, error: { code: 4500, message: msg } });
    }
}

async function handleFileDelete(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    if (!filePath) {
        write({ jsonrpc: "2.0", id, error: { code: 4400, message: "Missing filePath" } });
        return;
    }
    try {
        const { DeleteService } = await import("@cmtx/asset");
        const service = new DeleteService({ baseDirectory: process.cwd() });
        const target = await service.scanReferences(filePath);
        const result = await service.delete(target);
        write({
            jsonrpc: "2.0",
            id,
            result: {
                deleted: result.deletedCount,
                referencesRemoved: result.referencesRemovedFrom,
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        write({ jsonrpc: "2.0", id, error: { code: 4500, message: msg } });
    }
}

async function handleScanAnalyze(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const searchDir = getStringArg(args, "searchDir");
    if (!searchDir) {
        error(id, 4400, "Missing required parameter: searchDir");
        return;
    }

    const fileMatches = await fileService.filterImagesFromDirectory(searchDir, {
        mode: "sourceType",
        value: "local",
    });

    const localMatches = fileMatches.filter((f) => f.type === "local");

    const analysis = {
        images: localMatches.map((fmatch) => ({
            localPath: fmatch.absPath,
            fileSize: 0,
            referencedIn: [],
        })),
        skipped: [],
        totalSize: 0,
        totalCount: localMatches.length,
    };

    write({
        jsonrpc: "2.0",
        id,
        result: analysis as unknown as Record<string, unknown>,
    });
}

async function handleUploadPreview(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const searchDir = getStringArg(args, "searchDir");
    if (!searchDir) {
        error(id, 4400, "Missing required parameter: searchDir");
        return;
    }

    const fileMatches = await fileService.filterImagesFromDirectory(searchDir, {
        mode: "sourceType",
        value: "local",
    });

    const localMatches = fileMatches.filter((f) => f.type === "local");

    const preview = localMatches.map((fmatch) => ({
        imagePath: fmatch.absPath,
        remotePath: "",
        referencedIn: [],
    }));

    write({
        jsonrpc: "2.0",
        id,
        result: {
            preview,
            totals: {
                toReplace: 0,
                toDelete: localMatches.length,
            },
        },
    });
}

/**
 * 解析上传凭证：JSON-RPC args＋process.env 优先，不完整时回退配置文件（含 .env）。
 * 三处都没有时返回 null，由调用方报错。
 */
async function resolveUploadCredentials(
    args: Record<string, unknown>,
): Promise<CloudCredentials | null> {
    const provider =
        (getStringArg(args, "provider") as CloudCredentials["provider"]) || "aliyun-oss";
    try {
        return createCredentials(provider, {
            accessKeyId: getStringArg(args, "accessKeyId"),
            accessKeySecret: getStringArg(args, "accessKeySecret"),
            secretId: getStringArg(args, "secretId"),
            secretKey: getStringArg(args, "secretKey"),
            region: getStringArg(args, "region"),
            bucket: getStringArg(args, "bucket"),
        });
    } catch {
        return resolveCredentialsFromConfigFile();
    }
}

/**
 * 从默认配置文件解析凭证（配置文件＋.cmtx/.env 生效）。
 * 无配置文件或解析失败时返回 null，由调用方决定报错。
 */
async function resolveCredentialsFromConfigFile(): Promise<CloudCredentials | null> {
    try {
        const { ConfigLoader } = await import("@cmtx/asset/config");
        const loader = new ConfigLoader();
        const configPath = await loader.findDefaultConfig();
        if (!configPath) return null;
        const config = await loader.loadFromFile(configPath);
        const sid = (config.rules?.["upload-images"]?.useStorage as string) || "default";
        return (await loader.resolveStorageAdapter(config, sid)).credentials;
    } catch {
        return null;
    }
}

async function handleUploadRun(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const searchDir = getStringArg(args, "searchDir");
    if (!searchDir) {
        error(id, 4400, "Missing required parameter: searchDir");
        return;
    }

    // 优先级：JSON-RPC args＋process.env > 配置文件（含 .cmtx/.env）
    const credentials = await resolveUploadCredentials(args);
    if (!credentials) {
        error(
            id,
            4101,
            "Missing cloud credentials, set CMTX_ALIYUN_* or CMTX_TENCENT_* env vars",
        );
        return;
    }

    const adapter = await createAdapter(credentials);

    const ruleAdapter = await createRuleEngineAdapter();
    ruleAdapter.configureStorage(adapter, {
        prefix: getStringArg(args, "uploadPrefix") || "",
        namingTemplate: getStringArg(args, "namingTemplate"),
    });

    const fileMatches = await fileService.filterImagesFromDirectory(searchDir, {
        mode: "sourceType",
        value: "local",
    });
    const localMatches = fileMatches.filter((f) => f.type === "local");

    const filesWithImages = new Set<string>();
    localMatches.forEach((fmatch) => {
        const mdFiles = localMatches
            .filter((i) => i.absPath === fmatch.absPath)
            .map((i) => i.filePath);
        mdFiles.forEach((file) => filesWithImages.add(file));
    });

    const results: Array<Record<string, unknown>> = [];

    for (const filePath of Array.from(filesWithImages)) {
        try {
            const document = await fs.readFile(filePath, "utf-8");

            const result = await ruleAdapter.executeRule("upload-images", document, filePath, {
                baseDirectory: filePath,
                ruleConfig: { upload: true },
            });

            if (result.modified) {
                await fs.writeFile(filePath, result.content, "utf-8");
            }

            results.push({
                filePath,
                success: true,
                messages: result.messages,
            });
        } catch (uploadError) {
            results.push({
                filePath,
                success: false,
                error: uploadError instanceof Error ? uploadError.message : String(uploadError),
            });
        }
    }

    write({
        jsonrpc: "2.0",
        id,
        result: { count: results.length, results },
    });
}

async function handleFindFilesReferencingImage(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const imagePath = getStringArg(args, "imagePath");
    const searchDir = getStringArg(args, "searchDir");

    if (!imagePath || !searchDir) {
        error(id, 4400, "Missing required parameters: imagePath, searchDir");
        return;
    }

    const fileMatches = await fileService.filterImagesFromDirectory(
        searchDir,
        undefined,
        undefined,
    );

    const referencingFiles = new Set<string>();

    for (const fmatch of fileMatches) {
        if (fmatch.type === "local") {
            const imgPath = fmatch.absPath;

            const normalizedImagePath = path.normalize(imagePath);
            const normalizedImgPath = path.normalize(imgPath);

            if (
                normalizedImagePath === normalizedImgPath ||
                normalizedImagePath.endsWith(path.basename(normalizedImgPath))
            ) {
                const fileName = path.basename(imagePath);
                const allFiles = await fileService.scanDirectory(searchDir, {
                    patterns: ["**/*.md", "**/*.markdown"],
                });

                for (const fPath of allFiles) {
                    try {
                        const content = await fileService.readFileContent(fPath);
                        if (content.includes(fileName) || content.includes(imagePath)) {
                            referencingFiles.add(path.relative(searchDir, fPath));
                        }
                    } catch (e) {
                        consoleLogger.warn(`[WARN] Failed to read file ${fPath}:`, e);
                    }
                }
            }
        }
    }

    write({
        jsonrpc: "2.0",
        id,
        result: {
            files: Array.from(referencingFiles).sort(),
        },
    });
}

async function handleFindReferenceDetails(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const imagePath = getStringArg(args, "imagePath");
    const searchDir = getStringArg(args, "searchDir");

    if (!imagePath || !searchDir) {
        error(id, 4400, "Missing required parameters: imagePath, searchDir");
        return;
    }

    const references: Array<{
        file: string;
        locations: Array<{ line: number; column: number; text: string }>;
    }> = [];

    const allFiles = await fileService.scanDirectory(searchDir, {
        patterns: ["**/*.md", "**/*.markdown"],
    });

    const fileName = path.basename(imagePath);

    for (const fPath of allFiles) {
        try {
            const content = await fileService.readFileContent(fPath);
            const lines = content.split("\n");
            const locations: Array<{ line: number; column: number; text: string }> = [];

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                if (line.includes(fileName) || line.includes(imagePath)) {
                    const escapeRegex = (str: string): string =>
                        str.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

                    const patterns = [
                        new RegExp(String.raw`!\[[^\]]*\]\([^)]*${escapeRegex(fileName)}[^)]*\)`),
                        new RegExp(
                            `<img[^>]*src=["'][^"']*${escapeRegex(fileName)}[^"']*["'][^>]*>`,
                        ),
                        new RegExp(String.raw`\[.*\]:\s*[^\s]*${escapeRegex(fileName)}.*`),
                    ];

                    for (const pattern of patterns) {
                        const match = line.match(pattern);
                        if (match?.index !== undefined) {
                            locations.push({
                                line: i + 1,
                                column: match.index + 1,
                                text: match[0],
                            });
                        }
                    }
                }
            }

            if (locations.length > 0) {
                references.push({
                    file: path.relative(searchDir, fPath),
                    locations: locations.toSorted((a, b) => a.line - b.line || a.column - b.column),
                });
            }
        } catch (e) {
            consoleLogger.warn(`[WARN] Failed to find references in ${fPath}:`, e);
        }
    }

    write({
        jsonrpc: "2.0",
        id,
        result: { references },
    });
}

async function handleTransferAnalyze(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    const sourceDomain = getStringArg(args, "sourceDomain");

    if (!filePath) {
        error(id, 4400, "Missing required parameter: filePath");
        return;
    }

    try {
        const content = await fileService.readFileContent(filePath);
        const urlParser = createUrlParser({
            sourceDomains: sourceDomain ? [sourceDomain] : [],
        });

        const parsedUrls = urlParser.parseSourceUrls(content);
        const matchedUrls = parsedUrls.filter((url) => url.isMatch && url.remotePath);

        write({
            jsonrpc: "2.0",
            id,
            result: {
                total: parsedUrls.length,
                matched: matchedUrls.length,
                images: matchedUrls.map((url) => ({
                    originalUrl: url.originalUrl,
                    remotePath: url.remotePath,
                })),
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        error(id, 4300, `Failed to analyze: ${msg}`);
    }
}

async function handleTransferPreview(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    fileService: FileService,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    const sourceDomain = getStringArg(args, "sourceDomain");
    const targetDomain = getStringArg(args, "targetDomain");
    const prefix = getStringArg(args, "prefix");

    if (!filePath) {
        error(id, 4400, "Missing required parameter: filePath");
        return;
    }

    try {
        const content = await fileService.readFileContent(filePath);
        const urlParser = createUrlParser({
            sourceDomains: sourceDomain ? [sourceDomain] : [],
        });

        const parsedUrls = urlParser.parseSourceUrls(content);
        const matchedUrls = parsedUrls.filter((url) => url.isMatch && url.remotePath);

        const preview = matchedUrls.map((url) => {
            const fileName = url.remotePath?.split("/").pop() || "unknown";
            const newRemotePath = prefix ? `${prefix}/${fileName}` : fileName;
            const newUrl = targetDomain
                ? `${targetDomain.replace(/\/$/, "")}/${newRemotePath}`
                : newRemotePath;

            return {
                originalUrl: url.originalUrl,
                newUrl,
                remotePath: url.remotePath,
                newRemotePath,
            };
        });

        write({
            jsonrpc: "2.0",
            id,
            result: {
                total: preview.length,
                preview,
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        error(id, 4300, `Failed to preview: ${msg}`);
    }
}

interface CredentialFieldMap {
    keyField: string;
    secretField: string;
    defaultRegion: string;
}

const PROVIDER_CONFIGS: Record<
    string,
    CredentialFieldMap & { provider: CloudCredentials["provider"] }
> = {
    "aliyun-oss": {
        provider: "aliyun-oss",
        keyField: "AccessKeyId",
        secretField: "AccessKeySecret",
        defaultRegion: "oss-cn-hangzhou",
    },
    "tencent-cos": {
        provider: "tencent-cos",
        keyField: "SecretId",
        secretField: "SecretKey",
        defaultRegion: "ap-guangzhou",
    },
};

function buildCredentials(
    args: Record<string, unknown>,
    prefix: "source" | "target",
    provider: string,
): { cred: CloudCredentials | null; errorMsg: string | null } {
    const cfg = PROVIDER_CONFIGS[provider];
    if (!cfg) return { cred: null, errorMsg: `Unsupported provider: ${provider}` };

    const region =
        getStringArg(args, `${prefix}Region`) ??
        process.env[`${prefix.toUpperCase()}_REGION`] ??
        cfg.defaultRegion;
    const key =
        getStringArg(args, `${prefix}${cfg.keyField}`) ??
        process.env[`${prefix.toUpperCase()}_${cfg.keyField.toUpperCase()}`];
    const secret =
        getStringArg(args, `${prefix}${cfg.secretField}`) ??
        process.env[`${prefix.toUpperCase()}_${cfg.secretField.toUpperCase()}`];
    const bucket =
        getStringArg(args, `${prefix}Bucket`) ?? process.env[`${prefix.toUpperCase()}_BUCKET`];

    if (!key || !secret || !bucket) {
        return { cred: null, errorMsg: `Missing ${prefix} ${provider} credentials or bucket` };
    }

    const base = { provider: cfg.provider, region, bucket };
    const cred =
        cfg.keyField === "AccessKeyId"
            ? ({ ...base, accessKeyId: key, accessKeySecret: secret } as CloudCredentials)
            : ({ ...base, secretId: key, secretKey: secret } as CloudCredentials);
    return { cred, errorMsg: null };
}

async function handleTransferExecute(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    _projectRoot: string,
): Promise<void> {
    const filePath = getStringArg(args, "filePath");
    if (!filePath) {
        error(id, 4400, "Missing required parameter: filePath");
        return;
    }

    const provider = getStringArg(args, "provider") || "aliyun-oss";
    const sourceResult = buildCredentials(args, "source", provider);
    if (!sourceResult.cred) {
        error(id, 4101, sourceResult.errorMsg!);
        return;
    }
    const targetResult = buildCredentials(args, "target", provider);
    if (!targetResult.cred) {
        error(id, 4101, targetResult.errorMsg!);
        return;
    }

    const sourceDomain = getStringArg(args, "sourceDomain");
    const targetDomain = getStringArg(args, "targetDomain");
    const prefix = getStringArg(args, "prefix");
    const overwrite = getBooleanArg(args, "overwrite");
    const concurrency = getNumberArg(args, "concurrency") ?? 5;

    try {
        const sourceAdapter = await createAdapter(sourceResult.cred);
        const targetAdapter = await createAdapter(targetResult.cred);

        const transferConfig: InternalTransferConfig = {
            source: { adapter: sourceAdapter, domain: sourceDomain },
            target: { adapter: targetAdapter, domain: targetDomain, prefix, overwrite },
            options: {
                concurrency,
                onProgress: (progress) => {
                    write({
                        jsonrpc: "2.0",
                        result: { event: { type: "transfer:progress", progress } },
                    });
                },
            },
        };

        const manager = createTransferManager(transferConfig);
        const result = await manager.transferMarkdown(filePath);

        write({
            jsonrpc: "2.0",
            id,
            result: {
                total: result.total,
                succeeded: result.succeeded,
                failed: result.failed,
                skipped: result.skipped,
                mappings: result.mappings,
                errors: result.errors,
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        error(id, 4300, `Transfer failed: ${msg}`);
    }
}

async function handleDeleteImage(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
    _fileService: FileService,
): Promise<void> {
    const imagePath = getStringArg(args, "imagePath");
    const searchDir = getStringArg(args, "searchDir") ?? process.cwd();
    const force = getBooleanArg(args, "force");

    if (!imagePath) {
        error(id, 4400, "Missing required parameter: imagePath");
        return;
    }

    try {
        const deleteService = new DeleteService({ baseDirectory: searchDir });
        const result = await deleteService.safeDelete(imagePath, {
            force,
            strategy: "trash",
        });

        write({
            jsonrpc: "2.0",
            id,
            result: {
                deleted: result.deleted,
                success: result.success,
                hasReferences: result.detail.hasReferences,
                forceDeleted: result.detail.forceDeleted,
                referencesCount: result.detail.referencedIn.length,
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        error(id, 5000, `Delete failed: ${msg}`);
    }
}

async function handleCleanupImages(
    id: JsonRpcRequest["id"],
    args: Record<string, unknown>,
): Promise<void> {
    const searchDir = getStringArg(args, "searchDir") ?? process.cwd();
    const strategy = getStringArg(args, "strategy") ?? "trash";

    try {
        const deleteService = new DeleteService({ baseDirectory: searchDir });
        const result = await deleteService.pruneDirectory(searchDir, {
            strategy: strategy as "trash" | "move" | "hard-delete",
        });

        write({
            jsonrpc: "2.0",
            id,
            result: {
                totalOrphans: result.totalOrphans,
                deletedCount: result.deletedCount,
                failedCount: result.failedCount,
                freedSize: result.freedSize,
            },
        });
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        error(id, 5000, `Cleanup failed: ${msg}`);
    }
}
