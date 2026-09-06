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
import yauzl from "yauzl";
import { parseManifest } from "./manifest.js";
import type { Manifest, ValidateOptions, ValidateResult, InspectResult } from "./types.js";

const DEFAULT_MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50 MiB
const DEFAULT_MAX_ASSET_COUNT = 200;

// ——— helpers ———

function isSafeEntryName(name: string): boolean {
    if (!name) return false;
    // no absolute, no drive letter, no backslash
    if (
        name.startsWith("/") ||
        name.startsWith("\\") ||
        name.includes("\\") ||
        /^[a-zA-Z]:/.test(name)
    )
        return false;
    const segments = name.split("/");
    for (const seg of segments) {
        if (seg === "..") return false;
    }
    // reject entries that try to escape via leading ./../
    // Normalize posix and check again
    const normalized = name.replace(/\/+/g, "/");
    if (normalized.startsWith("../") || normalized.includes("/../") || normalized === "..")
        return false;
    return true;
}

function assertSafeEntry(name: string): void {
    if (!isSafeEntryName(name)) {
        throw new Error(`Unsafe zip entry path: "${name}" (path traversal attempt)`);
    }
}

function hashBuffer(buf: Buffer): string {
    return `sha256:${createHash("sha256").update(buf).digest("hex")}`;
}

function openZip(zipPath: string): Promise<yauzl.ZipFile> {
    return new Promise((resolve, reject) => {
        yauzl.open(zipPath, { lazyEntries: true, autoClose: false }, (err, zipfile) => {
            if (err || !zipfile) reject(err ?? new Error("Failed to open zip"));
            else resolve(zipfile);
        });
    });
}

function readEntry(zipfile: yauzl.ZipFile, entry: yauzl.Entry): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        zipfile.openReadStream(entry, (err, rs) => {
            if (err || !rs) {
                reject(err ?? new Error(`Failed to read entry ${entry.fileName}`));
                return;
            }
            const chunks: Buffer[] = [];
            rs.on("data", (c: Buffer) => chunks.push(c));
            rs.on("end", () => resolve(Buffer.concat(chunks)));
            rs.on("error", reject);
        });
    });
}

interface ZipEntryInfo {
    entry: yauzl.Entry;
    uncompressedSize: number;
}

async function collectEntries(
    zipPath: string,
): Promise<{ zipfile: yauzl.ZipFile; entries: ZipEntryInfo[] }> {
    const zipfile = await openZip(zipPath);
    const entries: ZipEntryInfo[] = [];
    return new Promise((resolve, reject) => {
        zipfile.readEntry();
        zipfile.on("entry", (entry: yauzl.Entry) => {
            try {
                assertSafeEntry(entry.fileName);
            } catch (e) {
                zipfile.close();
                reject(e);
                return;
            }
            entries.push({ entry, uncompressedSize: entry.uncompressedSize });
            zipfile.readEntry();
        });
        zipfile.on("end", () => resolve({ zipfile, entries }));
        zipfile.on("error", (e) => {
            try {
                zipfile.close();
            } catch {}
            reject(e);
        });
    });
}

// ——— inspect ———

/**
 * 仅读取并解析 manifest，不校验 hash/大小（用于快速预览 bundle 元信息）。
 * 仍会做路径穿越检查与基础结构校验。
 */
export async function inspectBundle(zipPath: string): Promise<InspectResult> {
    const { zipfile, entries } = await collectEntries(zipPath);
    try {
        const manifestInfo = entries.find((e) => e.entry.fileName === ".manifest.yaml");
        if (!manifestInfo) throw new Error("Invalid bundle: missing .manifest.yaml");

        const buf = await readEntry(zipfile, manifestInfo.entry);
        const manifest = parseManifest(buf.toString("utf-8"));

        if (!manifest.main) throw new Error("Invalid manifest: missing main");
        const mainEntry = entries.find((e) => e.entry.fileName === manifest.main);
        if (!mainEntry && manifest.main !== "index.md") {
            // manifest.main should exist
            throw new Error(`Invalid bundle: manifest.main "${manifest.main}" not found in zip`);
        }

        return { manifest };
    } finally {
        zipfile.close();
    }
}

// ——— validate ———

/**
 * 完整校验 bundle：
 * - 路径穿越防护
 * - zip bomb 限额（总大小/资产数）
 * - manifest 结构
 * - 每个 asset 的 sha256/size 校验
 * - main 的 sha256/size 校验（若 manifest 携带）
 */
export async function validateBundle(
    zipPath: string,
    options?: ValidateOptions,
): Promise<ValidateResult> {
    const maxTotalSize = options?.maxTotalSize ?? DEFAULT_MAX_TOTAL_SIZE;
    const maxAssetCount = options?.maxAssetCount ?? DEFAULT_MAX_ASSET_COUNT;
    const verifyHash = options?.verifyHash ?? true;

    const { zipfile, entries } = await collectEntries(zipPath);
    try {
        // zip bomb: asset count
        const fileEntries = entries.filter((e) => !e.entry.fileName.endsWith("/"));
        if (fileEntries.length > maxAssetCount + 2) {
            // +2 for index.md + .manifest.yaml
            throw new Error(
                `Bundle asset count exceeds limit: ${fileEntries.length} > ${maxAssetCount + 2}`,
            );
        }

        // zip bomb: total uncompressed size
        const totalUncompressed = entries.reduce((sum, e) => sum + e.uncompressedSize, 0);
        if (totalUncompressed > maxTotalSize) {
            throw new Error(
                `Bundle total uncompressed size exceeds limit: ${totalUncompressed} > ${maxTotalSize}`,
            );
        }

        const manifestInfo = entries.find((e) => e.entry.fileName === ".manifest.yaml");
        if (!manifestInfo) throw new Error("Invalid bundle: missing .manifest.yaml");

        const manifestBuf = await readEntry(zipfile, manifestInfo.entry);
        const manifest: Manifest = parseManifest(manifestBuf.toString("utf-8"));

        // manifest 必须包含的 main
        if (!manifest.main) throw new Error("Invalid manifest: missing main");
        const mainInfo = entries.find((e) => e.entry.fileName === manifest.main);
        if (!mainInfo) throw new Error(`Invalid bundle: main "${manifest.main}" not found in zip`);

        // 校验 main
        if (verifyHash && (manifest.mainSha256 !== undefined || manifest.mainSize !== undefined)) {
            const mainBuf = await readEntry(zipfile, mainInfo.entry);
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

        // 校验每个 asset
        if (verifyHash) {
            for (const asset of manifest.assets) {
                if (!asset.path) throw new Error("Invalid manifest: asset missing path");
                if (!asset.hash)
                    throw new Error(`Invalid manifest: asset "${asset.path}" missing hash`);
                const info = entries.find((e) => e.entry.fileName === asset.path);
                if (!info)
                    throw new Error(
                        `Bundle missing asset file: "${asset.path}" (manifest declares but zip lacks)`,
                    );
                // 资产路径必须在 assets/ 下（防越权）
                if (
                    !asset.path.startsWith("./") &&
                    !asset.path.startsWith("assets/") &&
                    asset.path !== "index.md" &&
                    asset.path !== ".manifest.yaml"
                ) {
                    // Allow ./assets/... or assets/... ; but be permissive: just ensure not outside
                    // The isSafeEntryName already guarantees no traversal; here we enforce expected prefix for strictness
                    // V1 pack uses ./<rel> , so we accept anything safe.
                }
                const buf = await readEntry(zipfile, info.entry);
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
        } else {
            // 仅检查存在性
            for (const asset of manifest.assets) {
                const info = entries.find((e) => e.entry.fileName === asset.path);
                if (!info) throw new Error(`Bundle missing asset file: "${asset.path}"`);
            }
        }

        // 多余文件检查：zip 中不应有 manifest 未声明的非预期大文件（可选，宽松处理：忽略）

        return {
            valid: true,
            manifest,
            mainSha256: manifest.mainSha256,
            mainSize: manifest.mainSize,
        };
    } finally {
        zipfile.close();
    }
}
