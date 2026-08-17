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

import { createHash, randomBytes } from "node:crypto";
import { createRemoteClient, scopeOf } from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { showError, showInfo } from "../infra/notification.js";

const logger = getModuleLogger("remote-config");

/** SecretStorage key 前缀（PAT 禁入配置文件——DEV-017 §安全约定） */
const PAT_KEY_PREFIX = "cmtx.remote.pat.";
/** globalState key：客户端稳定 origin（写入变更事件自滤，DEV-017 D8） */
const ORIGIN_KEY = "cmtx.remote.origin";

/** 读取配置的远端 base URL（空串 = 未配置） */
export function getRemoteBaseUrl(): string {
    return vscode.workspace.getConfiguration("cmtx").get<string>("remote.baseUrl", "").trim();
}

/** 读取 Admin URL（缺省推导 baseUrl origin + /admin） */
export function getRemoteAdminUrl(baseUrl: string): string {
    const explicit = vscode.workspace.getConfiguration("cmtx").get<string>("remote.adminUrl", "").trim();
    if (explicit) return explicit;
    try {
        return `${new URL(baseUrl).origin}/admin`;
    } catch {
        return "";
    }
}

/** PAT SecretStorage key（按 baseUrl scope 隔离，多空间共存） */
export function patKeyOf(baseUrl: string): string {
    return `${PAT_KEY_PREFIX}${scopeOf(baseUrl)}`;
}

/** 读取 PAT（无 = undefined） */
export async function getRemoteToken(context: vscode.ExtensionContext, baseUrl: string): Promise<string | undefined> {
    return context.secrets.get(patKeyOf(baseUrl));
}

/** 读取/生成客户端稳定 origin（globalState 持久化，非 secret） */
export function getRemoteOrigin(context: vscode.ExtensionContext): string {
    const existing = context.globalState.get<string>(ORIGIN_KEY);
    if (existing) return existing;
    const origin = `cmtx-vscode-${randomBytes(6).toString("base64url")}`;
    void context.globalState.update(ORIGIN_KEY, origin);
    return origin;
}

/** baseUrl 基本校验（http/https） */
export function isValidBaseUrl(input: string): boolean {
    try {
        const u = new URL(input);
        return u.protocol === "https:" || u.protocol === "http:";
    } catch {
        return false;
    }
}

/** baseUrl 指纹（配置流确认提示用；sha256 前 8 位，同 state scope） */
export function fingerprintOf(baseUrl: string): string {
    return createHash("sha256").update(baseUrl).digest("hex").slice(0, 8);
}

/**
 * 配置流（M4.1）：输入 baseUrl → 输入 PAT → 连接验证（manifest 握手）→ PAT 存 SecretStorage。
 * 成功返回 baseUrl；用户取消或验证失败返回 undefined。
 */
export async function configureRemote(context: vscode.ExtensionContext): Promise<string | undefined> {
    const current = getRemoteBaseUrl();
    const baseUrl = await vscode.window.showInputBox({
        title: "CMTX Remote: Connect to workspace (1/2)",
        prompt: "远端工作区 base URL（如 https://ew.example.com/remote/v1/blog）",
        value: current,
        ignoreFocusOut: true,
        validateInput: (v) => (isValidBaseUrl(v.trim()) ? undefined : "请输入合法的 http(s) URL"),
    });
    if (baseUrl === undefined) return undefined;
    const normalized = baseUrl.trim().replace(/\/+$/u, "");

    const token = await vscode.window.showInputBox({
        title: "CMTX Remote: Connect to workspace (2/2)",
        prompt: `Personal Access Token（仅存 VS Code SecretStorage，不写入任何配置文件）`,
        password: true,
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim().length >= 8 ? undefined : "token 长度至少 8 位"),
    });
    if (token === undefined) return undefined;

    // 连接验证：manifest 握手（protocol/version 不符会抛 RemoteApiError）
    const client = createRemoteClient({ baseUrl: normalized, token: token.trim() });
    try {
        const manifest = await client.init();
        logger.info(
            `Remote manifest OK: ${manifest.server?.name ?? "unknown"} capabilities=[${manifest.capabilities.join(",")}]`,
        );
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.error(`Remote connect failed: ${message}`);
        await showError(`连接远端失败：${message}`, undefined, { logMessage: `Remote connect failed: ${message}` });
        return undefined;
    }

    await context.secrets.store(patKeyOf(normalized), token.trim());
    if (normalized !== current) {
        await vscode.workspace
            .getConfiguration("cmtx")
            .update("remote.baseUrl", normalized, vscode.ConfigurationTarget.Workspace);
    }
    await showInfo(`已连接远端工作区（scope ${fingerprintOf(normalized)}）`);
    return normalized;
}

/** 断开：清除当前 baseUrl 对应的 PAT（保留 baseUrl 配置便于重连） */
export async function disconnectRemote(context: vscode.ExtensionContext): Promise<void> {
    const baseUrl = getRemoteBaseUrl();
    if (!baseUrl) return;
    await context.secrets.delete(patKeyOf(baseUrl));
    logger.info(`Remote PAT cleared (scope ${fingerprintOf(baseUrl)})`);
    await showInfo("已断开远端工作区（PAT 已清除，baseUrl 配置保留）");
}
