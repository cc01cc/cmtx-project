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

import { readFileSync } from "node:fs";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, stat } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { parseFileRefs, replaceFileRefs } from "@cmtx/core";
import type { FileRefReplaceOp } from "@cmtx/core";
import { ZipArchive } from "archiver";
import {
    computeSha256,
    computeSha256FromString,
    getFileSize,
    guessMime,
    generateManifest,
    serializeManifest,
} from "./manifest.js";
import type { ManifestEntry, PackOptions, PackResult } from "./types.js";

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

function inferRole(mime: string): string {
    return mime.startsWith("image/") ? "image" : "attachment";
}

export async function pack(markdownPath: string, options?: PackOptions): Promise<PackResult> {
    const absMd = resolve(markdownPath);
    const mdDir = dirname(absMd);
    const rawContent = await readFile(absMd, "utf-8");

    const keepFrontmatter = options?.keepFrontmatter ?? true;
    const mdContent = keepFrontmatter ? rawContent : rawContent.replace(FRONTMATTER_RE, "");

    const refs = parseFileRefs(mdContent);
    const localRefs = refs.filter((r) => r.type === "local");

    const skipFilter = options?.skipFilter;
    const filteredRefs = skipFilter ? localRefs.filter((r) => !skipFilter(r.src)) : localRefs;

    const seenSrcs = new Set<string>();
    const uniqueRefs = filteredRefs.filter((r) => {
        if (seenSrcs.has(r.src)) return false;
        seenSrcs.add(r.src);
        return true;
    });

    const entries: ManifestEntry[] = [];
    const rewriteOps: FileRefReplaceOp[] = [];

    for (const ref of uniqueRefs) {
        const absAsset = resolve(mdDir, ref.src);
        let assetStat;
        try {
            assetStat = await stat(absAsset);
        } catch {
            continue;
        }
        if (!assetStat.isFile()) continue;

        const relToMd = relative(mdDir, absAsset).split("\\").join("/");
        const zipAssetPath = relToMd.startsWith(".") ? relToMd : `./${relToMd}`;
        const mime = guessMime(absAsset);

        entries.push({
            path: zipAssetPath,
            originalPath: ref.src,
            hash: computeSha256(absAsset),
            size: getFileSize(absAsset),
            mime,
            role: inferRole(mime),
        });

        if (ref.src !== zipAssetPath) {
            rewriteOps.push({
                field: "src",
                pattern: ref.src,
                targetRefType: ref.refType,
                newSrc: zipAssetPath,
            });
        }
    }

    let packedMd = mdContent;
    if (rewriteOps.length > 0) {
        packedMd = replaceFileRefs(mdContent, rewriteOps).newText;
    }

    const mainSha256 = computeSha256FromString(packedMd);
    const mainSize = Buffer.byteLength(packedMd, "utf-8");
    const manifest = generateManifest("index.md", entries, { mainSha256, mainSize });
    const manifestYaml = serializeManifest(manifest);

    const baseName = absMd.replace(/\.[^.]+$/, "");
    const zipPath = options?.outputPath ?? `${baseName}.zip`;

    await mkdir(dirname(zipPath), { recursive: true });

    const output = createWriteStream(zipPath);
    const archive = new ZipArchive({ zlib: { level: 9 } });

    archive.pipe(output);
    archive.append(packedMd, { name: "index.md" });
    archive.append(manifestYaml, { name: ".manifest.yaml" });

    for (const entry of entries) {
        const absAsset = resolve(mdDir, entry.originalPath);
        archive.append(createReadStream(absAsset), { name: entry.path });
    }

    await archive.finalize();
    await new Promise<void>((resolve, reject) => {
        output.on("close", () => resolve());
        output.on("error", reject);
    });

    const { size: totalSize } = await stat(zipPath);

    return { zipPath, manifest, assetCount: entries.length, totalSize };
}
