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

import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { showError } from "../infra/notification.js";
import { draftWorkspaceDir } from "./session.js";
import type { RemoteSession } from "./session.js";

const logger = getModuleLogger("remote-paste-image");

/** 支持的剪贴板图片 MIME（服务端 images 端点自行校验类型/大小） */
export const PASTE_IMAGE_MIMES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"] as const;

const PASTE_KIND = vscode.DocumentDropOrPasteEditKind.Empty.append("markdown", "image");

/**
 * 图片粘贴上传（M4.5）：剪贴板图片 → POST {images} 一步端点 → 插入返回 URL。
 * 仅作用于 remote drafts 工作区文件（其他 markdown 走默认粘贴行为）。
 */
export class RemoteImagePasteProvider implements vscode.DocumentPasteEditProvider {
    constructor(private readonly getSession: () => RemoteSession | null) {}

    async provideDocumentPasteEdits(
        document: vscode.TextDocument,
        _ranges: readonly vscode.Range[],
        dataTransfer: vscode.DataTransfer,
        _context: vscode.DocumentPasteEditContext,
        token: vscode.CancellationToken,
    ): Promise<vscode.DocumentPasteEdit[] | undefined> {
        const session = this.getSession();
        if (!session) return undefined;
        if (!this.isRemoteDraftFile(session, document.uri.fsPath)) return undefined;

        for (const mime of PASTE_IMAGE_MIMES) {
            const item = dataTransfer.get(mime);
            const file = item?.asFile();
            if (!file) continue;
            if (token.isCancellationRequested) return undefined;
            try {
                const data = await file.data();
                const filename = file.name ?? `pasted-${Date.now()}.${mimeExt(mime)}`;
                const result = await session.client.uploadImage(data, filename);
                logger.info(`Image pasted & uploaded: ${filename} → ${result.url}${result.deduplicated ? " (dedup)" : ""}`);
                const alt = filename.replace(/\.[^.]+$/u, "");
                const edit = new vscode.DocumentPasteEdit(`![${alt}](${result.url})`, "上传图片到远端", PASTE_KIND);
                return [edit];
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                logger.error(`Paste upload failed: ${message}`);
                await showError(`图片上传失败：${message}`);
                return undefined;
            }
        }
        return undefined;
    }

    private isRemoteDraftFile(session: RemoteSession, fsPath: string): boolean {
        const dir = draftWorkspaceDir(session.store).replaceAll("\\", "/");
        return fsPath.replaceAll("\\", "/").startsWith(`${dir}/`);
    }
}

/** 注册粘贴 provider（index.ts 组装调用） */
export function registerImagePasteProvider(getSession: () => RemoteSession | null): vscode.Disposable {
    return vscode.languages.registerDocumentPasteEditProvider(
        { language: "markdown", scheme: "file" },
        new RemoteImagePasteProvider(getSession),
        {
            pasteMimeTypes: [...PASTE_IMAGE_MIMES],
            providedPasteEditKinds: [PASTE_KIND],
        },
    );
}

function mimeExt(mime: string): string {
    return mime === "image/svg+xml" ? "svg" : (mime.split("/")[1] ?? "png");
}
