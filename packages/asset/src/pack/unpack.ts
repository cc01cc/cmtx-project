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

import { createWriteStream } from "node:fs";
import { access, mkdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import yauzl from "yauzl";
import { parseManifest } from "./manifest.js";
import type { Manifest, UnpackOptions, UnpackResult } from "./types.js";

export async function unpack(zipPath: string, options?: UnpackOptions): Promise<UnpackResult> {
    const absZip = resolve(zipPath);
    const outputDir = resolve(options?.outputDir ?? ".");
    const overwrite = options?.overwrite ?? false;

    const entries = await _extractZip(absZip, outputDir, overwrite);

    const manifestEntry = entries.find((e) => e.name === ".manifest.yaml");
    if (!manifestEntry) {
        throw new Error("Invalid zip: missing .manifest.yaml");
    }

    const manifestContent = await readFile(manifestEntry.path, "utf-8");
    const manifest: Manifest = parseManifest(manifestContent);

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
): Promise<ExtractedEntry[]> {
    return new Promise((resolve, reject) => {
        const entries: ExtractedEntry[] = [];

        yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
            if (err || !zipfile) {
                reject(err ?? new Error("Failed to open zip"));
                return;
            }

            zipfile.readEntry();

            zipfile.on("entry", (entry: yauzl.Entry) => {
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
