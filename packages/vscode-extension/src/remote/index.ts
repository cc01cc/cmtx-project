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
import { getCurrentWorkspaceFolder } from "../infra/cmtx-config.js";
import { getModuleLogger } from "../infra/unified-logger.js";
import { AutoSaveController } from "./auto-save.js";
import {
    connectCommand,
    deleteDraftCommand,
    disconnectCommand,
    handleAutoSaveConflict,
    newDraftCommand,
    openDocumentCommand,
    openDraftCommand,
    openInAdminCommand,
    promoteCommand,
    pullCommand,
    refreshCommand,
    resolveConflictCommand,
    setExtensionContext,
    type RemoteCommandContext,
} from "./commands.js";
import { getRemoteBaseUrl, getRemoteToken } from "./config.js";
import { registerImagePasteProvider } from "./paste-image.js";
import { RemoteSession } from "./session.js";
import { RemoteStatusBarController } from "./status-bar.js";
import { RemoteWorkspaceTreeProvider, type RemoteNode } from "./tree.js";

const logger = getModuleLogger("remote");

/**
 * Remote Workspace 组装入口（PLAN-173 M4）。
 * extension.ts activate 中调用；全部组件共享同一 session 槽位。
 */
export async function activateRemoteWorkspace(context: vscode.ExtensionContext): Promise<void> {
    setExtensionContext(context);

    let session: RemoteSession | null = null;

    const tree = new RemoteWorkspaceTreeProvider();
    const statusBar = new RemoteStatusBarController();
    const autoSave = new AutoSaveController((draftId, error) => void handleAutoSaveConflict(commandCtx, draftId, error));

    const commandCtx: RemoteCommandContext = {
        getSession: () => session,
        establishSession: async () => {
            const folder = getCurrentWorkspaceFolder();
            if (!folder) {
                logger.warn("No workspace folder; remote workspace unavailable");
                return null;
            }
            try {
                session = await RemoteSession.connect(context, folder.uri.fsPath);
            } catch (error) {
                logger.error(`Session connect failed: ${error instanceof Error ? error.message : String(error)}`);
                session = null;
            }
            bindSession(session);
            return session;
        },
        teardownSession: () => {
            session = null;
            bindSession(null);
        },
        flushAutoSave: (fsPath) => autoSave.flush(fsPath),
        refreshTree: () => tree.reload(),
        refreshStatus: () => {
            if (!session) statusBar.showDisconnected();
            else statusBar.showSynced(session.conflicts.length);
        },
    };

    function bindSession(next: RemoteSession | null): void {
        tree.setSession(next);
        autoSave.setSession(next);
        if (!next) statusBar.showDisconnected();
        else statusBar.showSynced(next.conflicts.length);
    }

    context.subscriptions.push(
        tree,
        statusBar,
        autoSave,
        vscode.window.registerTreeDataProvider("cmtx.remoteWorkspace", tree),
        registerImagePasteProvider(() => session),
        vscode.commands.registerCommand("cmtx.remote.connect", () => connectCommand(commandCtx)),
        vscode.commands.registerCommand("cmtx.remote.disconnect", () => disconnectCommand(commandCtx)),
        vscode.commands.registerCommand("cmtx.remote.pull", () => pullCommand(commandCtx)),
        vscode.commands.registerCommand("cmtx.remote.refresh", () => refreshCommand(commandCtx)),
        vscode.commands.registerCommand("cmtx.remote.newDraft", () => newDraftCommand(commandCtx)),
        vscode.commands.registerCommand("cmtx.remote.openDraft", (node?: RemoteNode) => openDraftCommand(commandCtx, node)),
        vscode.commands.registerCommand("cmtx.remote.openDocument", (node?: RemoteNode) => openDocumentCommand(commandCtx, node)),
        vscode.commands.registerCommand("cmtx.remote.promote", (node?: RemoteNode) => promoteCommand(commandCtx, node)),
        vscode.commands.registerCommand("cmtx.remote.deleteDraft", (node?: RemoteNode) => deleteDraftCommand(commandCtx, node)),
        vscode.commands.registerCommand("cmtx.remote.resolveConflict", (node?: RemoteNode) => resolveConflictCommand(commandCtx, node)),
        vscode.commands.registerCommand("cmtx.remote.openInAdmin", (node?: RemoteNode) => openInAdminCommand(commandCtx, node)),
        // 配置变更（baseUrl 换绑）→ 重建会话
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration("cmtx.remote.baseUrl")) {
                void commandCtx.establishSession().then((s) => {
                    if (s) void pullCommand(commandCtx);
                });
            }
        }),
    );

    // 启动时静默连接（已有 baseUrl + PAT 才尝试；不打扰未配置用户）
    if (getRemoteBaseUrl()) {
        const baseUrl = getRemoteBaseUrl();
        const token = await getRemoteToken(context, baseUrl);
        if (token) {
            const established = await commandCtx.establishSession();
            if (established) {
                logger.info("Remote workspace auto-connected on startup");
                void pullCommand(commandCtx);
            }
        } else {
            logger.warn("Remote baseUrl configured but PAT missing; waiting for manual connect");
        }
    }
}
