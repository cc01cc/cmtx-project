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
import { createWriteStream } from "node:fs";
import { access, mkdir, readFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import yauzl from "yauzl";
import { parseManifest } from "./manifest.js";
import type { Manifest, UnpackOptions, UnpackResult } from "./types.js";

const DEFAULT_MAX_TOTAL_SIZE = 50 * 1024 * 1024;
const DEFAULT_MAX_ASSET_COUNT = 200;

function isSafeEntryName(name: string): boolean {
    if (!name) return false;
    if (
        name.startsWith("/") ||
        name.startsWith("\\") ||
        name.includes("\\") ||
        /^[a-zA-Z]:/.test(name)
    )
        return false;
    if (name.split("/").includes("..")) return false;
    const normalized = name.replace(/\/+/g, "/");
    if (normalized.startsWith("../") || normalized.includes("/../") || normalized === "..")
        return false;
    return true;
}

function isSafeOutputPath(outputDir: string, entryName: string): boolean {
    const resolvedOutput = resolve(outputDir);
    const resolvedPath = resolve(join(resolvedOutput, entryName));
    return resolvedPath === resolvedOutput || resolvedPath.startsWith(resolvedOutput + sep);
}

function hashBuffer(buf: Buffer): string {
    return `sha256:${createHash("sha256").update(buf).digest("hex")}`;
}

function computeFileSha256(filePath: string, content: Buffer): string {
    void filePath;
    return hashBuffer(content);
}

export async function unpack(zipPath: string, options?: UnpackOptions): Promise<UnpackResult> {
    const absZip = resolve(zipPath);
    const outputDir = resolve(options?.outputDir ?? ".");
    const overwrite = options?.overwrite ?? false;
    const verifyHash = options?.verifyHash ?? true;
    const maxTotalSize = options?.maxTotalSize ?? DEFAULT_MAX_TOTAL_SIZE;
    const maxAssetCount = options?.maxAssetCount ?? DEFAULT_MAX_ASSET_COUNT;

    const entries = await _extractZip(absZip, outputDir, overwrite, maxTotalSize, maxAssetCount);

    let manifestEntry = entries.find((e) => e.name === ".manifest.yaml");
    let manifestContent: string;
    if (manifestEntry) {
        manifestContent = await readFile(manifestEntry.path, "utf-8");
    } else if (!overwrite) {
        // when overwrite:false and manifest already existed, read existing file (best-effort); still validate later via hash if needed
        try {
            manifestContent = await readFile(join(outputDir, ".manifest.yaml"), "utf-8");
            // create a synthetic entry for downstream
            manifestEntry = { name: ".manifest.yaml", path: join(outputDir, ".manifest.yaml") };
        } catch {
            throw new Error("Invalid bundle: missing .manifest.yaml");
        }
    } else {
        throw new Error("Invalid bundle: missing .manifest.yaml");
    }
    const manifest: Manifest = parseManifest(manifestContent);

    if (verifyHash) {
        const extractedNames = new Set(entries.map((e) => e.name));
        // verify main — skip if not extracted (overwrite:false and file existed)
        if (manifest.mainSha256 !== undefined || manifest.mainSize !== undefined) {
            if (!extractedNames.has(manifest.main) && !overwrite) {
                // skipped due to existing file, do not verify hash/size against stale file
            } else {
                const mainPath = join(outputDir, manifest.main);
                const mainBuf = await readFile(mainPath);
                if (manifest.mainSize !== undefined && mainBuf.byteLength !== manifest.mainSize) {
                    throw new Error(
                        `Main size mismatch: expected ${manifest.mainSize}, got ${mainBuf.byteLength}`,
                    );
                }
                if (manifest.mainSha256) {
                    const actual = hashBuffer(mainBuf);
                    if (actual !== manifest.mainSha256) {
                        throw new Error(
                            `Main sha256 mismatch: expected ${manifest.mainSha256}, got ${actual}`,
                        );
                    }
                }
            }
        }
        // verify assets
        for (const asset of manifest.assets) {
            if (!extractedNames.has(asset.path) && !overwrite) {
                // skipped due to existing file, do not verify
                continue;
            }
            const assetPath = join(outputDir, asset.path);
            let buf: Buffer;
            try {
                buf = await readFile(assetPath);
            } catch {
                throw new Error(`Bundle missing asset file after extract: "${asset.path}"`);
            }
            if (buf.byteLength !== asset.size) {
                throw new Error(
                    `Asset size mismatch for "${asset.path}": expected ${asset.size}, got ${buf.byteLength}`,
                );
            }
            const actualHash = hashBuffer(buf);
            if (actualHash !== asset.hash) {
                throw new Error(
                    `Asset hash mismatch for "${asset.path}": expected ${asset.hash}, got ${actualHash}`,
                );
            }
        }
    }

    const mainPath = join(outputDir, manifest.main);
    const assetPaths = manifest.assets.map((a) => join(outputDir, a.path));

    return { mainPath, manifest, assetPaths };
}

interface ExtractedEntry {
    name: string;
    path: string;
}

function _extractZip(
    zipPath: string,
    outputDir: string,
    overwrite: boolean,
    maxTotalSize: number,
    maxAssetCount: number,
): Promise<ExtractedEntry[]> {
    return new Promise((resolve, reject) => {
        const entries: ExtractedEntry[] = [];
        let totalUncompressed = 0;
        let fileCount = 0;

        yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
            if (err || !zipfile) {
                reject(err ?? new Error("Failed to open zip"));
                return;
            }

            zipfile.readEntry();

            zipfile.on("entry", (entry: yauzl.Entry) => {
                // traversal check on entry name
                if (!isSafeEntryName(entry.fileName)) {
                    zipfile.close();
                    reject(new Error(`Unsafe zip entry path: "${entry.fileName}"`));
                    return;
                }
                if (!isSafeOutputPath(outputDir, entry.fileName)) {
                    zipfile.close();
                    reject(new Error(`Zip entry escapes output directory: "${entry.fileName}"`));
                    return;
                }

                // limits (count / size) - count files only (not dirs)
                const isDir = entry.fileName.endsWith("/");
                if (!isDir) {
                    fileCount += 1;
                    totalUncompressed += entry.uncompressedSize;
                    if (fileCount > maxAssetCount + 2) {
                        zipfile.close();
                        reject(
                            new Error(
                                `Bundle asset count exceeds limit: ${fileCount} > ${maxAssetCount + 2}`,
                            ),
                        );
                        return;
                    }
                    if (totalUncompressed > maxTotalSize) {
                        zipfile.close();
                        reject(
                            new Error(
                                `Bundle total uncompressed size exceeds limit: ${totalUncompressed} > ${maxTotalSize}`,
                            ),
                        );
                        return;
                    }
                }

                const entryPath = join(outputDir, entry.fileName);

                if (entry.fileName.endsWith("/")) {
                    mkdir(entryPath, { recursive: true })
                        .then(() => zipfile.readEntry())
                        .catch(reject);
                    return;
                }

                mkdir(dirname(entryPath), { recursive: true })
                    .then(async () => {
                        if (!overwrite) {
                            try {
                                await access(entryPath);
                                zipfile.readEntry();
                                return;
                            } catch {
                                // file does not exist, proceed
                            }
                        }

                        zipfile.openReadStream(entry, (readErr, readStream) => {
                            if (readErr || !readStream) {
                                reject(readErr ?? new Error("Failed to read entry"));
                                return;
                            }

                            const writeStream = createWriteStream(entryPath);
                            readStream.pipe(writeStream);
                            writeStream.on("finish", () => {
                                entries.push({ name: entry.fileName, path: entryPath });
                                zipfile.readEntry();
                            });
                            writeStream.on("error", reject);
                        });
                    })
                    .catch(reject);
            });

            zipfile.on("end", () => {
                resolve(entries);
            });

            zipfile.on("error", reject);
        });
    });
}
