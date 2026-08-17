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

import type { RemoteDocumentSummary, RemoteDraft, SyncStatus } from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { titleOfPayload } from "./markdown.js";
import type { RemoteSession } from "./session.js";

const logger = getModuleLogger("remote-tree");

/** 五态 → 图标（DEV-017 §7 五态：synced/local-ahead/remote-ahead/conflict/deleted-remote） */
export const STATUS_ICONS: Record<SyncStatus, string> = {
    synced: "check",
    "local-ahead": "arrow-up",
    "remote-ahead": "arrow-down",
    conflict: "warning",
    "deleted-remote": "trash",
};

/** 五态 → 中文描述（tooltip/description） */
export const STATUS_LABELS: Record<SyncStatus, string> = {
    synced: "已同步",
    "local-ahead": "本地领先",
    "remote-ahead": "远端更新",
    conflict: "冲突",
    "deleted-remote": "远端已删",
};

export type RemoteNodeKind = "group-documents" | "group-drafts" | "document" | "draft" | "placeholder";

/** tree 节点（contextValue 供 package.json menus when 匹配） */
export class RemoteNode extends vscode.TreeItem {
    constructor(
        readonly kind: RemoteNodeKind,
        label: string,
        collapsible: vscode.TreeItemCollapsibleState = vscode.TreeItemCollapsibleState.None,
    ) {
        super(label, collapsible);
    }
}

function statusNode(kind: "document" | "draft", label: string, status: SyncStatus, id: string): RemoteNode {
    const node = new RemoteNode(kind, label);
    node.id = `${kind}:${id}`;
    node.contextValue = `cmtx.remote.${kind}.${status}`;
    node.iconPath = new vscode.ThemeIcon(STATUS_ICONS[status], statusColor(status));
    node.description = STATUS_LABELS[status];
    node.tooltip = `${label}\n状态：${STATUS_LABELS[status]}`;
    node.command = {
        command: kind === "draft" ? "cmtx.remote.openDraft" : "cmtx.remote.openDocument",
        title: "Open",
        arguments: [node],
    };
    return node;
}

/** 冲突/删除态着色（ThemeIcon 第二参；其余默认色） */
function statusColor(status: SyncStatus): vscode.ThemeColor | undefined {
    if (status === "conflict") return new vscode.ThemeColor("list.warningForeground");
    if (status === "deleted-remote") return new vscode.ThemeColor("list.errorForeground");
    return undefined;
}

/**
 * Remote Workspace tree（M4.2）：
 * - Documents 组：远端文档列表（只读浏览，五态标记本地同步状态）
 * - Drafts 组：远端草稿工作区（五态图标，点击打开编辑）
 * 未连接时显示 placeholder 引导连接。
 */
export class RemoteWorkspaceTreeProvider implements vscode.TreeDataProvider<RemoteNode>, vscode.Disposable {
    private readonly refreshEmitter = new vscode.EventEmitter<RemoteNode | undefined>();
    readonly onDidChangeTreeData = this.refreshEmitter.event;

    private session: RemoteSession | null = null;
    private documents: RemoteDocumentSummary[] = [];
    private drafts: RemoteDraft[] = [];
    private sessionDisposable: vscode.Disposable | null = null;

    /** 绑定/解绑会话（connect/disconnect 时调用；自动订阅状态事件刷新） */
    setSession(session: RemoteSession | null): void {
        this.sessionDisposable?.dispose();
        this.sessionDisposable = null;
        this.session = session;
        this.documents = [];
        this.drafts = [];
        if (session) {
            this.sessionDisposable = session.onDidChangeState(() => this.refresh());
        }
        this.refresh();
    }

    refresh(): void {
        this.refreshEmitter.fire(undefined);
    }

    /** 拉取远端列表数据（pull 之后或 refresh 命令调用；失败仅记日志不阻断渲染） */
    async reload(): Promise<void> {
        if (!this.session) return;
        try {
            const [docs, drafts] = await Promise.all([
                this.collectDocuments(),
                this.session.listRemoteDrafts(),
            ]);
            this.documents = docs;
            this.drafts = drafts;
        } catch (error) {
            logger.warn(`Remote tree reload failed: ${error instanceof Error ? error.message : String(error)}`);
        }
        this.refresh();
    }

    private async collectDocuments(): Promise<RemoteDocumentSummary[]> {
        const out: RemoteDocumentSummary[] = [];
        let cursor: string | undefined;
        let guard = 0;
        let hasMore = true;
        while (hasMore) {
            const page = await this.session!.client.listDocuments({ cursor, limit: 100 });
            out.push(...page.data);
            cursor = page.nextCursor;
            hasMore = pageHasMore(page) && ++guard <= 50;
        }
        return out;
    }

    getTreeItem(element: RemoteNode): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: RemoteNode): Promise<RemoteNode[]> {
        if (!this.session) {
            if (element) return [];
            const hint = new RemoteNode("placeholder", "未连接远端工作区");
            hint.description = "点击 Connect 配置";
            hint.iconPath = new vscode.ThemeIcon("plug");
            hint.command = { command: "cmtx.remote.connect", title: "Connect" };
            return [hint];
        }
        if (!element) {
            return [
                new RemoteNode("group-documents", "Documents", vscode.TreeItemCollapsibleState.Expanded),
                new RemoteNode("group-drafts", "Drafts", vscode.TreeItemCollapsibleState.Expanded),
            ];
        }
        if (element.kind === "group-documents") {
            if (this.documents.length === 0) return [emptyHint("无远端文档（或尚未 Refresh）")];
            return this.documents.map((d) =>
                statusNode("document", d.slug, this.session!.classifyDocument(d.slug, d.etag ?? null), d.slug),
            );
        }
        if (element.kind === "group-drafts") {
            if (this.drafts.length === 0) return [emptyHint("无草稿（导航 + 新建）")];
            return this.drafts.map((d) => {
                const label = titleOfPayload(d.payload, `草稿 #${d.draftId}`);
                const node = statusNode("draft", label, this.session!.classifyDraft(d, d.draftId), String(d.draftId));
                if (d.targetPostSlug) node.tooltip = `${label}\n目标文章：${d.targetPostSlug}\n状态：${node.description}`;
                return node;
            });
        }
        return [];
    }

    dispose(): void {
        this.sessionDisposable?.dispose();
        this.refreshEmitter.dispose();
    }
}

function emptyHint(text: string): RemoteNode {
    const node = new RemoteNode("placeholder", text);
    node.iconPath = new vscode.ThemeIcon("info");
    return node;
}

function pageHasMore(page: { nextCursor?: string }): boolean {
    return page.nextCursor !== undefined && page.nextCursor !== "";
}
