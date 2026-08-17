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

import { RemoteApiError, type ConflictRecord } from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { confirm, showError, showInfo, showWarning } from "../infra/notification.js";
import { configureRemote, disconnectRemote, getRemoteAdminUrl, getRemoteBaseUrl } from "./config.js";
import { presentConflict, presentConflicts } from "./conflict-ui.js";
import { suggestSlug, titleOfPayload } from "./markdown.js";
import { draftLocalPath, type RemoteSession } from "./session.js";
import type { RemoteNode } from "./tree.js";

const logger = getModuleLogger("remote-commands");

/** 命令层共享上下文（index.ts 组装注入；session 可空 = 未连接） */
export interface RemoteCommandContext {
    getSession(): RemoteSession | null;
    /** connect 成功后重建会话并绑定各组件 */
    establishSession(): Promise<RemoteSession | null>;
    /** disconnect 后清理会话绑定 */
    teardownSession(): void;
    /** 冲刷自动保存（promote/打开远端覆盖前） */
    flushAutoSave(fsPath: string): Promise<void>;
    refreshTree(): Promise<void>;
    refreshStatus(): void;
}

/** 未连接时的统一提示 */
async function requireSession(ctx: RemoteCommandContext): Promise<RemoteSession | null> {
    const session = ctx.getSession();
    if (session) return session;
    const action = await showWarning("尚未连接远端工作区", ["连接…"], {
        logMessage: "Remote command invoked without session",
    });
    if (action === "连接…") await connectCommand(ctx);
    return ctx.getSession();
}

/** cmtx.remote.connect（M4.1 配置流入口） */
export async function connectCommand(ctx: RemoteCommandContext): Promise<void> {
    const baseUrl = await configureRemote(await getExtensionContext());
    if (!baseUrl) return;
    const session = await ctx.establishSession();
    if (!session) {
        await showError("会话建立失败：PAT 缺失或 manifest 握手失败");
        return;
    }
    await pullCommand(ctx);
}

/** cmtx.remote.disconnect */
export async function disconnectCommand(ctx: RemoteCommandContext): Promise<void> {
    if (!getRemoteBaseUrl()) {
        await showInfo("未配置远端工作区");
        return;
    }
    if (!(await confirm("断开远端工作区？将清除本机保存的 PAT（远端数据不受影响）", "断开"))) return;
    await disconnectRemote(await getExtensionContext());
    ctx.teardownSession();
}

/** cmtx.remote.pull：拉取 + 冲突引导 + 树刷新 */
export async function pullCommand(ctx: RemoteCommandContext): Promise<void> {
    const session = await requireSession(ctx);
    if (!session) return;
    try {
        const result = await session.pull();
        if (result.conflicts.length > 0) {
            const resolved = await presentConflicts(session, result.conflicts);
            await showInfo(`拉取完成：应用 ${result.applied.length} 项，冲突已解决 ${resolved}/${result.conflicts.length}`);
        } else if (result.applied.length > 0 || result.deletedRemote.length > 0) {
            await showInfo(
                `拉取完成：应用 ${result.applied.length} 项` +
                    (result.deletedRemote.length > 0 ? `，${result.deletedRemote.length} 项远端已删（本地移入 .cmtx/trash）` : ""),
            );
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await showError(`拉取失败：${message}`);
    }
    await ctx.refreshTree();
    ctx.refreshStatus();
}

/** cmtx.remote.refresh（仅刷新 tree 数据） */
export async function refreshCommand(ctx: RemoteCommandContext): Promise<void> {
    if (!(await requireSession(ctx))) return;
    await ctx.refreshTree();
}

/** cmtx.remote.newDraft：输入标题 → 远端建草稿 → 本地落盘打开 */
export async function newDraftCommand(ctx: RemoteCommandContext): Promise<void> {
    const session = await requireSession(ctx);
    if (!session) return;
    const title = await vscode.window.showInputBox({
        title: "CMTX Remote: New draft",
        prompt: "草稿标题（frontmatter title）",
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim() ? undefined : "标题不能为空"),
    });
    if (title === undefined) return;
    try {
        const draft = await session.client.createDraft({ payload: { title: title.trim(), body: "" } });
        const { path } = session.materializeDraft(draft);
        await openFile(path);
        await ctx.refreshTree();
        logger.info(`Draft created: #${draft.draftId} (${title.trim()})`);
    } catch (error) {
        await showError(`新建草稿失败：${error instanceof Error ? error.message : String(error)}`);
    }
}

/** cmtx.remote.openDraft（tree 点击） */
export async function openDraftCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const session = await requireSession(ctx);
    if (!session || !node) return;
    const draftId = node.id?.split(":")[1];
    if (!draftId) return;
    try {
        const draft = await session.client.getDraft(draftId);
        const { path, written } = session.materializeDraft(draft);
        if (!written) {
            await showWarning("本地有未同步改动，已打开现有本地文件（未覆盖）");
        }
        await openFile(path);
    } catch (error) {
        await showError(`打开草稿失败：${error instanceof Error ? error.message : String(error)}`);
    }
}

/** cmtx.remote.openDocument（tree 点击） */
export async function openDocumentCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const session = await requireSession(ctx);
    if (!session || !node) return;
    const slug = node.id?.split(":").slice(1).join(":");
    if (!slug) return;
    try {
        const { path, written } = await session.materializeDocument(slug);
        if (!written) {
            await showWarning("本地有未同步改动，已打开现有本地文件（未覆盖）");
        }
        await openFile(path);
    } catch (error) {
        await showError(`打开文档失败：${error instanceof Error ? error.message : String(error)}`);
    }
}

/**
 * cmtx.remote.promote（M4.7）：发布草稿。
 * - 发布前冲刷自动保存，确保远端 payload 为最新
 * - 编辑草稿（targetPostSlug）：携带建稿时文章 etag 作 If-Match；409 → 引导重拉文章
 * - 新建草稿：缺 slug → inputBox（标题推导预填，D12）
 */
export async function promoteCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const session = await requireSession(ctx);
    if (!session) return;
    const draftId = node?.id?.split(":")[1] ?? draftIdFromActiveEditor(session);
    if (!draftId) {
        await showWarning("请先在 Remote Workspace 树中选中一个草稿（或打开草稿文件）");
        return;
    }
    const localPath = draftLocalPath(session.store, draftId);
    await ctx.flushAutoSave(localPath);

    try {
        const draft = await session.client.getDraft(draftId);
        const options: { slug?: string; ifMatch?: string } = {};
        if (draft.targetPostSlug) {
            // 编辑草稿：建稿时文章 etag（本地同步状态里有记录才带，缺省服务端按无锁处理）
            const tracked = session.state.documents[draft.targetPostSlug];
            if (tracked?.etag) options.ifMatch = tracked.etag;
        } else {
            const title = titleOfPayload(draft.payload, "");
            const slug = await vscode.window.showInputBox({
                title: "CMTX Remote: Publish draft",
                prompt: "新文章 slug（发布后 URL 路径的一部分）",
                value: suggestSlug(title),
                ignoreFocusOut: true,
                validateInput: (v) =>
                    /^(?:\d{4}-\d{2}\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(v.trim()) ? undefined : "小写字母/数字/连字符（可选 YYYY-MM/ 前缀）",
            });
            if (slug === undefined) return;
            options.slug = slug.trim();
        }
        const result = await session.client.promoteDraft(draftId, options);
        await showInfo(`已发布：${result.slug}（revision ${result.revision}）`);
        // 服务端已清理草稿；本地工作文件移入回收站（可恢复，绝不硬删）
        await moveToTrash(localPath);
        session.untrackDraft(draftId);
        await ctx.refreshTree();
    } catch (error) {
        if (error instanceof RemoteApiError && error.status === 409) {
            const action = await showError(
                `发布冲突：文章已被他人修改（${error.message}）。重拉文章后需重新编辑。`,
                ["重拉文章"],
                { logMessage: `Promote conflict: draft ${draftId}: ${error.message}` },
            );
            if (action === "重拉文章") await pullCommand(ctx);
            return;
        }
        await showError(`发布失败：${error instanceof Error ? error.message : String(error)}`);
    }
}

/** cmtx.remote.deleteDraft：作废草稿（远端删 + 本地文件入回收站） */
export async function deleteDraftCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const session = await requireSession(ctx);
    if (!session || !node) return;
    const draftId = node.id?.split(":")[1];
    if (!draftId) return;
    if (!(await confirm(`作废草稿「${node.label}」？远端草稿将删除（本地文件移入回收站）`, "作废"))) return;
    try {
        await session.client.deleteDraft(draftId);
        await moveToTrash(draftLocalPath(session.store, draftId));
        session.untrackDraft(draftId);
        await ctx.refreshTree();
        await showInfo("草稿已作废");
    } catch (error) {
        await showError(`作废失败：${error instanceof Error ? error.message : String(error)}`);
    }
}

/** cmtx.remote.resolveConflict（M4.5 入口：tree 冲突节点 / 活动编辑器） */
export async function resolveConflictCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const session = await requireSession(ctx);
    if (!session) return;
    const key = node?.id?.split(":").slice(1).join(":");
    const record = findConflict(session.conflicts, key);
    if (!record) {
        const action = await showWarning("当前没有该条目的待决冲突（可能已解决或需重新拉取）", ["拉取"], {
            logMessage: `resolveConflict: no pending record for ${key ?? "(active editor)"}`,
        });
        if (action === "拉取") await pullCommand(ctx);
        return;
    }
    await presentConflict(session, record);
    ctx.refreshStatus();
}

/** cmtx.remote.openInAdmin（M4.6）：节点 → 对应 Admin 页面；无节点 → Admin 首页 */
export async function openInAdminCommand(ctx: RemoteCommandContext, node?: RemoteNode): Promise<void> {
    const baseUrl = getRemoteBaseUrl();
    if (!baseUrl) {
        await showWarning("未配置远端工作区");
        return;
    }
    const adminUrl = getRemoteAdminUrl(baseUrl);
    if (!adminUrl) {
        await showError("无法推导 Admin URL（请配置 cmtx.remote.adminUrl）");
        return;
    }
    let target = adminUrl;
    const key = node?.id?.split(":").slice(1).join(":");
    if (node?.kind === "document" && key) {
        target = `${adminUrl}/articles/${encodeURIComponent(key)}/edit`;
    } else if (node?.kind === "draft" && key) {
        const session = ctx.getSession();
        const draft = session ? await session.client.getDraft(key).catch(() => null) : null;
        target = draft?.targetPostSlug
            ? `${adminUrl}/articles/${encodeURIComponent(draft.targetPostSlug)}/edit`
            : `${adminUrl}/articles`;
    }
    await vscode.env.openExternal(vscode.Uri.parse(target));
}

/** 自动保存 409 → 冲突 UI 桥接（AutoSaveController 回调签名对齐） */
export async function handleAutoSaveConflict(ctx: RemoteCommandContext, draftId: string, error: RemoteApiError): Promise<void> {
    const session = ctx.getSession();
    if (!session) return;
    const action = await showWarning(
        `草稿 #${draftId} 自动保存冲突：远端已被修改（${error.message}）`,
        ["解决冲突…", "稍后"],
        { logMessage: `Auto-save conflict on draft ${draftId}: ${error.message}` },
    );
    if (action !== "解决冲突…") return;
    // 重拉获取三方素材（base/local/remote 齐全）后走三选
    const result = await session.pull().catch(() => null);
    const record = findConflict(result?.conflicts ?? session.conflicts, draftId);
    if (record) {
        await presentConflict(session, record);
        ctx.refreshStatus();
    } else {
        await showInfo("拉取后未发现该草稿冲突（远端可能已回退），可继续编辑");
    }
}

/** 活动编辑器路径 → draftId（drafts 工作区文件才有效） */
function draftIdFromActiveEditor(session: RemoteSession): string | null {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.uri.scheme !== "file") return null;
    const dir = session.store.dir.replaceAll("\\", "/") + "/workspace/drafts/";
    const path = editor.document.uri.fsPath.replaceAll("\\", "/");
    if (!path.startsWith(dir)) return null;
    const m = /^([^.]+)\.md$/u.exec(path.slice(dir.length));
    return m ? m[1] : null;
}

function findConflict(records: readonly ConflictRecord[], key: string | undefined): ConflictRecord | undefined {
    if (!key) return records[0];
    return records.find((r) => r.key === key);
}

async function openFile(path: string): Promise<void> {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(path));
    await vscode.window.showTextDocument(doc);
}

/** 本地文件移入 OS 回收站（文件操作安全约束：禁硬删） */
async function moveToTrash(path: string): Promise<void> {
    try {
        await vscode.workspace.fs.delete(vscode.Uri.file(path), { useTrash: true });
    } catch (error) {
        // 文件不存在等场景不阻断主流程
        logger.warn(`moveToTrash skipped: ${path} (${error instanceof Error ? error.message : String(error)})`);
    }
}

// ExtensionContext 由 index.ts 在 activate 时注入（命令函数保持无 vscode 全局状态耦合）
let extensionContext: vscode.ExtensionContext | null = null;
export function setExtensionContext(context: vscode.ExtensionContext): void {
    extensionContext = context;
}
async function getExtensionContext(): Promise<vscode.ExtensionContext> {
    if (!extensionContext) throw new Error("Remote commands not initialized");
    return extensionContext;
}
