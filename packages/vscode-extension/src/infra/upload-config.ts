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

import type { StorageAdapter } from "@cmtx/storage";
import { createStorageAdapterAsync } from "../container.js";
import { getStorageConfig, getUploadConfigFromCmtx, loadCmtxConfig } from "./cmtx-config.js";
import * as vscode from "vscode";

export interface ExplorerUploadConfig {
    adapter: StorageAdapter;
    namingTemplate: string;
    prefix: string;
    conflictStrategy: { type: "skip-all" | "replace-all" };
}

export async function createUploadConfig(
    workspaceFolder: vscode.WorkspaceFolder,
): Promise<ExplorerUploadConfig | undefined> {
    const cmtxConfig = await loadCmtxConfig(workspaceFolder);
    if (!cmtxConfig) {
        return undefined;
    }

    const storageConfig = getStorageConfig(cmtxConfig);
    if (!storageConfig) {
        return undefined;
    }

    const adapter = await createStorageAdapterAsync(storageConfig);
    const uploadParams = getUploadConfigFromCmtx(cmtxConfig);
    const strategy = (uploadParams.conflictStrategy as string) ?? "skip";

    return {
        adapter,
        namingTemplate: (uploadParams.namingTemplate as string) ?? "{name}.{ext}",
        prefix: (uploadParams.prefix as string) ?? "",
        conflictStrategy: strategy === "overwrite" ? { type: "replace-all" } : { type: "skip-all" },
    };
}
