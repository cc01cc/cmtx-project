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
import { readFileSync, statSync } from "node:fs";
import { extname } from "node:path";
import * as yaml from "js-yaml";
import type { Manifest, ManifestEntry } from "./types.js";

const MANIFEST_VERSION = "v1";

const MIME_MAP: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".ico": "image/x-icon",
    ".pdf": "application/pdf",
    ".drawio": "application/xml",
    ".mp4": "video/mp4",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
};

/**
 * 根据文件扩展名猜测 MIME 类型
 * @internal 封装扩展名→MIME 映射表，用户应直接使用 `mime-types` 等专业库
 */
export function guessMime(filePath: string): string {
    const ext = extname(filePath).toLowerCase();
    return MIME_MAP[ext] ?? "application/octet-stream";
}

/**
 * 计算文件的 SHA256 哈希
 * @internal 封装 crypto.createHash，用户应直接使用 Node crypto API
 */
export function computeSha256(filePath: string): string {
    const data = readFileSync(filePath);
    return `sha256:${createHash("sha256").update(data).digest("hex")}`;
}

/**
 * 获取文件大小
 * @internal 封装 fs.statSync，用户应直接使用 fs API
 */
export function getFileSize(filePath: string): number {
    return statSync(filePath).size;
}

export function generateManifest(main: string, entries: ManifestEntry[]): Manifest {
    return {
        version: MANIFEST_VERSION,
        main,
        createdAt: new Date().toISOString(),
        assets: entries,
    };
}

export function serializeManifest(manifest: Manifest): string {
    const yamlObj: Record<string, unknown> = {
        version: manifest.version,
        main: manifest.main,
        created_at: manifest.createdAt,
        assets: manifest.assets.map((a) => ({
            path: a.path,
            original_path: a.originalPath,
            hash: a.hash,
            size: a.size,
            mime: a.mime,
        })),
    };
    return yaml.dump(yamlObj, { lineWidth: 120, noRefs: true });
}

export function parseManifest(content: string): Manifest {
    const raw = yaml.load(content) as Record<string, unknown>;
    if (!raw || typeof raw !== "object") {
        throw new Error("Invalid manifest: not an object");
    }

    const version = String(raw.version ?? "");
    if (!version) {
        throw new Error("Invalid manifest: missing version");
    }

    const main = String(raw.main ?? "");
    if (!main) {
        throw new Error("Invalid manifest: missing main");
    }

    const createdAt = String(raw.created_at ?? new Date().toISOString());

    const rawAssets = Array.isArray(raw.assets) ? raw.assets : [];
    const assets: ManifestEntry[] = rawAssets.map((a: Record<string, unknown>) => ({
        path: String(a.path ?? ""),
        originalPath: String(a.original_path ?? ""),
        hash: String(a.hash ?? ""),
        size: Number(a.size ?? 0),
        mime: String(a.mime ?? "application/octet-stream"),
    }));

    return { version, main, createdAt, assets };
}
