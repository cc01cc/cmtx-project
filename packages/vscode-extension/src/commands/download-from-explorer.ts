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

/**
 * Explorer 右键下载命令
 *
 * @module download-from-explorer
 * @description
 * 支持在 Explorer 中右键 Markdown 文件，下载其中所有 web 图片到本地目录。
 * 不依赖存储配置，直接通过 HTTP 下载公开 URL。
 */

import { dirname } from "node:path";
import { createDownloadService } from "@cmtx/asset/download";
import * as vscode from "vscode";
import { showError, showInfo } from "../infra/notification.js";

/**
 * 从 Explorer 右键菜单下载 Markdown 文件中的 web 图片
 *
 * @param uri - 右键选中的文件 URI（由 VS Code 菜单传入）
 */
export async function downloadFromExplorer(uri: vscode.Uri): Promise<void> {
    if (uri.fsPath.endsWith(".md") === false) {
        await showError("Selected file is not a Markdown file");
        return;
    }

    const fileDir = dirname(uri.fsPath);
    const defaultOutputDir = `${fileDir}/images`;

    const outputDir = await vscode.window.showInputBox({
        prompt: "Enter output directory for downloaded images",
        value: defaultOutputDir,
        placeHolder: defaultOutputDir,
    });

    if (!outputDir) {
        return;
    }

    try {
        await vscode.window.withProgress(
            {
                location: vscode.ProgressLocation.Notification,
                title: "CMTX: Downloading images...",
                cancellable: false,
            },
            async () => {
                const service = createDownloadService({
                    options: {
                        outputDir,
                        concurrency: 5,
                    },
                });

                const result = await service.downloadFromMarkdown(uri.fsPath);

                if (result.failed > 0) {
                    await showError(
                        `Downloaded ${result.succeeded}/${result.total}, ${result.failed} failed`,
                    );
                } else {
                    await showInfo(`Downloaded ${result.succeeded} images to ${outputDir}`);
                }
            },
        );
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await showError(`Download failed: ${message}`);
    }
}
