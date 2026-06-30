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

import chalk from "chalk";
import type { OutputFormat } from "../types/cli.js";
import type { ImageEntry, LocalImageEntry, DirectoryAnalysis } from "@cmtx/asset/file";
import type { CheckLinksResult, LinkCheckResult } from "@cmtx/asset";
import type { AggregatedLinksResult } from "./link-aggregator.js";

export function formatAnalyzeResult(
    analysis: DirectoryAnalysis,
    format: OutputFormat = "table",
): string {
    switch (format) {
        case "json":
            return formatAnalyzeJSON(analysis);
        case "table":
            return formatAnalyzeTable(analysis);
        case "plain":
            return formatAnalyzePlain(analysis);
    }
}

function isLocal(entry: ImageEntry): entry is LocalImageEntry {
    return entry.type === "local";
}

function formatAnalyzeJSON(analysis: DirectoryAnalysis): string {
    const totalReferences = analysis.images.reduce((sum, img) => sum + img.referencedBy.length, 0);
    return JSON.stringify(
        {
            success: true,
            timestamp: new Date().toISOString(),
            result: {
                summary: {
                    total: analysis.images.length,
                    referenced: analysis.summary.referenced,
                    orphan: analysis.summary.orphan,
                    totalSize: analysis.summary.totalSize,
                    totalReferences,
                    mdFiles: analysis.summary.mdFiles,
                },
                images: analysis.images,
            },
        },
        null,
        2,
    );
}

function formatAnalyzeTable(analysis: DirectoryAnalysis): string {
    const lines: string[] = [];
    const totalReferences = analysis.images.reduce((sum, img) => sum + img.referencedBy.length, 0);

    lines.push("Analyze Result");
    lines.push("");

    if (analysis.images.length > 0) {
        const header = `  ${"Image".padEnd(30)} ${"Size".padStart(10)} ${"Refs".padStart(6)} ${"Files".padStart(6)}  Status`;
        const sep = `  ${"-".repeat(30)} ${"-".repeat(10)} ${"-".repeat(6)} ${"-".repeat(6)}  ${"-".repeat(8)}`;
        lines.push(header);
        lines.push(sep);
        for (const entry of analysis.images) {
            const sizeStr =
                isLocal(entry) && entry.fileSize > 0
                    ? `${(entry.fileSize / 1024).toFixed(1)} KB`
                    : "-";
            const uniqueFiles = new Set(entry.referencedBy).size;
            const status = isLocal(entry) && entry.orphan ? "[orphan]" : "";
            lines.push(
                `  ${entry.src.padEnd(30)} ${sizeStr.padStart(10)} ${String(entry.referencedBy.length).padStart(6)} ${String(uniqueFiles).padStart(6)}  ${status.padEnd(8)}`,
            );
        }
    }

    lines.push("");
    lines.push(
        `Summary: ${analysis.summary.referenced} referenced, ${analysis.summary.orphan} orphan, ` +
            `${(analysis.summary.totalSize / 1024).toFixed(1)} KB total, ${totalReferences} references, ` +
            `${analysis.summary.mdFiles} md files`,
    );

    const withRefs = analysis.images.filter((i) => !isLocal(i) || !i.orphan);
    if (withRefs.length > 0) {
        lines.push("");
        lines.push("Reference Details:");
        for (const entry of withRefs) {
            const refCount = new Map<string, number>();
            for (const fp of entry.referencedBy) {
                refCount.set(fp, (refCount.get(fp) ?? 0) + 1);
            }
            lines.push(`  ${entry.src}`);
            for (const [filePath, count] of refCount) {
                lines.push(`    ${filePath}  (${count})`);
            }
        }
    }

    const orphans = analysis.images.filter((i) => isLocal(i) && i.orphan);
    if (orphans.length > 0) {
        lines.push("");
        lines.push("Orphan Images:");
        for (const entry of orphans) {
            lines.push(`  ${entry.src}  [orphan]`);
        }
    }

    return lines.join("\n");
}

function formatAnalyzePlain(analysis: DirectoryAnalysis): string {
    const totalReferences = analysis.images.reduce((sum, img) => sum + img.referencedBy.length, 0);
    const lines: string[] = [
        `[ANALYZE] ${analysis.summary.referenced} referenced, ${analysis.summary.orphan} orphan, ` +
            `${analysis.summary.totalSize} bytes, ${totalReferences} references, ${analysis.summary.mdFiles} md files`,
    ];

    if (analysis.images.length > 0) {
        lines.push("");
        lines.push("images:");
        for (const entry of analysis.images) {
            const uniqueFiles = new Set(entry.referencedBy).size;
            const sizeStr = isLocal(entry) && entry.fileSize > 0 ? `${entry.fileSize} bytes` : "-";
            const orphanTag = isLocal(entry) && entry.orphan ? " [orphan]" : "";
            lines.push(
                `  ${entry.src}${orphanTag} (${sizeStr}, ${entry.referencedBy.length} refs, ${uniqueFiles} files)`,
            );
            if (isLocal(entry) && !entry.orphan && entry.referencedBy.length > 0) {
                const refCount = new Map<string, number>();
                for (const fp of entry.referencedBy) {
                    refCount.set(fp, (refCount.get(fp) ?? 0) + 1);
                }
                for (const [filePath, count] of refCount) {
                    lines.push(`    ${filePath}  (${count})`);
                }
            }
        }
    }

    return lines.join("\n");
}

export function formatUploadPreview(
    preview: { imagePath: string; remotePath: string }[],
    willReplace: number,
    willDelete: number,
    format: OutputFormat = "table",
): string {
    switch (format) {
        case "json":
            return JSON.stringify(
                {
                    success: true,
                    dryRun: true,
                    timestamp: new Date().toISOString(),
                    preview: {
                        uploads: preview,
                        willReplaceInFiles: willReplace,
                        willDeleteFiles: willDelete,
                    },
                },
                null,
                2,
            );
        case "table":
            return formatPreviewTable(preview, willReplace, willDelete);
        case "plain":
            return formatPreviewPlain(preview, willReplace, willDelete);
    }
}

function formatPreviewTable(
    preview: { imagePath: string; remotePath: string }[],
    willReplace: number,
    willDelete: number,
): string {
    let output = chalk.bold("\nUpload Preview (dry-run)\n");

    output += chalk.cyan("Files to upload:\n");
    for (const item of preview) {
        output += chalk.dim(`  ${item.imagePath} -> ${item.remotePath}\n`);
    }

    output += chalk.bold("\nExpected operations:\n");
    output += chalk.dim(`  Replace references in ${willReplace} files\n`);
    output += chalk.dim(`  Delete ${willDelete} local files\n`);
    output += chalk.yellow("\nThis is a preview, no changes were made.\n");

    return output;
}

function formatPreviewPlain(
    preview: { imagePath: string; remotePath: string }[],
    willReplace: number,
    willDelete: number,
): string {
    const lines: string[] = [
        "[DRY-RUN] Upload Preview",
        `[Upload] ${preview.length} files`,
        `[Replace] ${willReplace} files`,
        `[Delete] ${willDelete} local files`,
    ];

    for (const item of preview) {
        lines.push(`  ${item.imagePath} -> ${item.remotePath}`);
    }

    return lines.join("\n");
}

export function formatError(error: Error | string): string {
    const message = typeof error === "string" ? error : error.message;
    return chalk.red(`ERROR: ${message}`);
}

export function formatSuccess(message: string): string {
    return chalk.green(`OK: ${message}`);
}

export function formatWarning(message: string): string {
    return chalk.yellow(`WARN: ${message}`);
}

export function formatInfo(message: string): string {
    return chalk.blue(`INFO: ${message}`);
}

export function truncateUrl(url: string, maxLength = 60): string {
    if (url.length <= maxLength) return url;
    const ellipsis = "...";
    return url.slice(0, maxLength - ellipsis.length) + ellipsis;
}

export function formatLinksResult(
    result: CheckLinksResult,
    format: OutputFormat = "table",
): string {
    switch (format) {
        case "json":
            return formatLinksJSON(result);
        case "table":
            return formatLinksTable(result);
        case "plain":
            return formatLinksPlain(result);
    }
}

export function formatAggregatedLinksResult(
    aggregated: AggregatedLinksResult,
    format: OutputFormat = "table",
): string {
    switch (format) {
        case "json":
            return formatAggregatedLinksJSON(aggregated);
        case "table":
            return formatAggregatedLinksTable(aggregated);
        case "plain":
            return formatAggregatedLinksPlain(aggregated);
    }
}

function formatAggregatedLinksJSON(aggregated: AggregatedLinksResult): string {
    return JSON.stringify(
        {
            success: true,
            timestamp: new Date().toISOString(),
            summary: {
                fileCount: aggregated.fileCount,
                totalLinks: aggregated.totalLinks,
                brokenCount: aggregated.brokenCount,
            },
            files: aggregated.files.map(({ filePath, result }) => ({
                filePath,
                summary: {
                    total: result.total,
                    remoteCount: result.remoteCount,
                    localCount: result.localCount,
                    remoteExistsCount: result.remoteExistsCount,
                    remoteNotFoundCount: result.remoteNotFoundCount,
                    remoteFailedCount: result.remoteFailedCount,
                    localExistsCount: result.localExistsCount,
                    localMissingCount: result.localMissingCount,
                },
                results: result.results,
            })),
        },
        null,
        2,
    );
}

function formatAggregatedLinksTable(aggregated: AggregatedLinksResult): string {
    const lines: string[] = [];

    for (const { filePath, result } of aggregated.files) {
        const broken = result.results.filter((r) => !r.exists);
        if (broken.length === 0) continue;

        lines.push(filePath);
        for (const entry of broken) {
            const status = formatLinkStatus(entry);
            lines.push(`  [${entry.type}] ${entry.url} -> ${status}`);
        }
        lines.push("");
    }

    lines.push(
        `Summary: ${aggregated.fileCount} files scanned, ${aggregated.totalLinks} links checked, ${aggregated.brokenCount} broken links found`,
    );

    return lines.join("\n");
}

function formatAggregatedLinksPlain(aggregated: AggregatedLinksResult): string {
    const lines: string[] = [
        `[LINK CHECK] ${aggregated.fileCount} files, ${aggregated.totalLinks} links, ${aggregated.brokenCount} broken`,
    ];

    for (const { filePath, result } of aggregated.files) {
        const broken = result.results.filter((r) => !r.exists);
        if (broken.length === 0) continue;

        lines.push("");
        lines.push(`[FILE] ${filePath}`);
        for (const entry of broken) {
            const status = formatLinkStatus(entry);
            lines.push(`  [${entry.type}] ${entry.url} -> ${status}`);
        }
    }

    return lines.join("\n");
}

function formatLinkStatus(entry: LinkCheckResult): string {
    if (entry.type === "remote") {
        if (entry.exists) return "OK";
        if (entry.error) return `FAIL: ${entry.error}`;
        return `HTTP ${entry.statusCode}`;
    }
    return entry.exists ? "OK" : "MISSING";
}

function formatLinksJSON(result: CheckLinksResult): string {
    return JSON.stringify(
        {
            success: true,
            timestamp: new Date().toISOString(),
            summary: {
                total: result.total,
                remote: result.remoteCount,
                local: result.localCount,
                remoteExists: result.remoteExistsCount,
                remoteNotFound: result.remoteNotFoundCount,
                remoteFailed: result.remoteFailedCount,
                localExists: result.localExistsCount,
                localMissing: result.localMissingCount,
            },
            results: result.results,
        },
        null,
        2,
    );
}

function formatLinksTable(result: CheckLinksResult): string {
    const lines: string[] = [];

    lines.push("Link Check Result");
    lines.push("");

    if (result.results.length > 0) {
        const urlMaxLen = 60;
        const header = `  ${"URL".padEnd(urlMaxLen)} ${"Type".padStart(6)} ${"Status".padStart(8)} ${"Detail".padStart(10)}`;
        const sep = `  ${"-".repeat(urlMaxLen)} ${"-".repeat(6)} ${"-".repeat(8)} ${"-".repeat(10)}`;
        lines.push(header);
        lines.push(sep);

        for (const entry of result.results) {
            const urlStr = truncateUrl(entry.url, urlMaxLen).padEnd(urlMaxLen);
            const typeStr = entry.type.padStart(6);
            let statusStr: string;
            let detailStr = "";

            if (entry.type === "remote") {
                if (entry.exists) {
                    statusStr = chalk.green("OK").padStart(8);
                } else if (entry.error) {
                    statusStr = chalk.red("FAIL").padStart(8);
                    detailStr = chalk.dim(entry.error.slice(0, 10));
                } else {
                    statusStr = chalk.red(`HTTP ${entry.statusCode}`).padStart(8);
                }
            } else {
                statusStr = entry.exists
                    ? chalk.green("OK").padStart(8)
                    : chalk.red("MISSING").padStart(8);
            }

            lines.push(`  ${urlStr} ${typeStr} ${statusStr} ${detailStr}`);
        }
    }

    lines.push("");
    lines.push(
        `Summary: ${result.remoteExistsCount}/${result.remoteCount} remote, ` +
            `${result.localExistsCount}/${result.localCount} local` +
            (result.remoteFailedCount > 0 ? `, ${result.remoteFailedCount} failed` : ""),
    );

    return lines.join("\n");
}

function formatLinksPlain(result: CheckLinksResult): string {
    const lines: string[] = [
        `[LINK CHECK] ${result.remoteExistsCount}/${result.remoteCount} remote, ` +
            `${result.localExistsCount}/${result.localCount} local` +
            (result.remoteFailedCount > 0 ? `, ${result.remoteFailedCount} failed` : ""),
    ];

    if (result.results.length > 0) {
        lines.push("");
        lines.push("results:");
        for (const entry of result.results) {
            const status =
                entry.type === "remote"
                    ? entry.exists
                        ? "OK"
                        : entry.error
                          ? `FAIL: ${entry.error}`
                          : `HTTP ${entry.statusCode}`
                    : entry.exists
                      ? "OK"
                      : "MISSING";
            lines.push(`  [${entry.type}] ${entry.url} -> ${status}`);
        }
    }

    return lines.join("\n");
}
