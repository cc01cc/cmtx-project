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

import { RemoteApiError } from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { draftWorkspaceDir } from "./session.js";
import type { RemoteSession } from "./session.js";

const logger = getModuleLogger("remote-autosave");

/** 冲突回调（409 时由 commands 层接冲突 UI；避免 auto-save → UI 反向依赖） */
export type ConflictHandler = (draftId: string, error: RemoteApiError) => void;

/**
 * 草稿自动保存（M4.3）：监听编辑器变更，debounce 后 PUT drafts（乐观锁）。
 * - 仅处理 drafts 工作区目录（store.dir/workspace/drafts/）下的 .md 文件
 * - 409 冲突：不再自动重试，转 ConflictHandler 走三选 UI
 * - 其余错误：记日志 + 状态栏由调用方处理（自动保存不弹窗打扰）
 */
export class AutoSaveController implements vscode.Disposable {
    private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
    private readonly listener: vscode.Disposable;
    private session: RemoteSession | null = null;

    constructor(private readonly onConflict: ConflictHandler) {
        this.listener = vscode.workspace.onDidChangeTextDocument((e) => this.onDocumentChanged(e));
    }

    setSession(session: RemoteSession | null): void {
        this.clearAll();
        this.session = session;
    }

    /** 从文件路径解析 draftId（仅 drafts 工作区目录内文件返回非 null） */
    draftIdOfPath(fsPath: string): string | null {
        if (!this.session) return null;
        const dir = draftWorkspaceDir(this.session.store);
        const normalizedPath = fsPath.replaceAll("\\", "/");
        const normalizedDir = dir.replaceAll("\\", "/");
        if (!normalizedPath.startsWith(`${normalizedDir}/`)) return null;
        const name = normalizedPath.slice(normalizedDir.length + 1);
        const m = /^([^.]+)\.md$/u.exec(name);
        return m ? m[1] : null;
    }

    private onDocumentChanged(e: vscode.TextDocumentChangeEvent): void {
        if (!this.session) return;
        if (!vscode.workspace.getConfiguration("cmtx").get<boolean>("remote.autoSave", true)) return;
        const doc = e.document;
        if (doc.uri.scheme !== "file" || doc.languageId !== "markdown") return;
        const draftId = this.draftIdOfPath(doc.uri.fsPath);
        if (draftId === null) return;
        if (e.contentChanges.length === 0) return;

        const delay = vscode.workspace.getConfiguration("cmtx").get<number>("remote.autoSaveDelayMs", 2000);
        const key = doc.uri.toString();
        const existing = this.timers.get(key);
        if (existing) clearTimeout(existing);
        this.timers.set(
            key,
            setTimeout(() => {
                this.timers.delete(key);
                void this.save(draftId, doc.getText());
            }, delay),
        );
    }

    private async save(draftId: string, markdown: string): Promise<void> {
        if (!this.session) return;
        try {
            const updated = await this.session.pushDraft(draftId, markdown);
            logger.info(`Draft ${draftId} auto-saved (revision ${updated.revision})`);
        } catch (error) {
            if (error instanceof RemoteApiError && error.code === "conflict") {
                logger.warn(`Draft ${draftId} auto-save conflict: ${error.message}`);
                this.onConflict(draftId, error);
                return;
            }
            logger.error(`Draft ${draftId} auto-save failed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /** 立即冲刷指定文件的待保存内容（promote/关闭前调用，防丢最后一次编辑） */
    async flush(fsPath: string): Promise<void> {
        const key = vscode.Uri.file(fsPath).toString();
        const timer = this.timers.get(key);
        if (!timer || !this.session) return;
        clearTimeout(timer);
        this.timers.delete(key);
        const draftId = this.draftIdOfPath(fsPath);
        if (draftId === null) return;
        const doc = vscode.workspace.textDocuments.find((d) => d.uri.toString() === key);
        if (doc) await this.save(draftId, doc.getText());
    }

    private clearAll(): void {
        for (const timer of this.timers.values()) clearTimeout(timer);
        this.timers.clear();
    }

    dispose(): void {
        this.clearAll();
        this.listener.dispose();
    }
}
