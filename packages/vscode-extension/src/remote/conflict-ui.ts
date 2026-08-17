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

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ConflictChoice, ConflictRecord } from "@cmtx/remote";
import * as vscode from "vscode";
import { getModuleLogger } from "../infra/unified-logger.js";
import { showWarning } from "../infra/notification.js";
import type { RemoteSession } from "./session.js";

const logger = getModuleLogger("remote-conflict");

const CHOICE_REMOTE = "用远端（放弃本地改动）";
const CHOICE_LOCAL = "本地强推（重建草稿覆盖远端）";
const CHOICE_COPY = "存冲突副本（本地改动另存，应用远端）";
const CHOICE_DIFF = "查看 diff…";

/** 三选文案 → 引擎 choice 映射（纯函数便于测试） */
export function mapChoice(selection: string | undefined): ConflictChoice | "diff" | null {
    switch (selection) {
        case CHOICE_REMOTE:
            return "remote";
        case CHOICE_LOCAL:
            return "local";
        case CHOICE_COPY:
            return "copy";
        case CHOICE_DIFF:
            return "diff";
        default:
            return null;
    }
}

/** 打开三方 diff（local ↔ remote；base 落于冲突提示文案） */
async function openDiff(session: RemoteSession, record: ConflictRecord): Promise<void> {
    const dir = join(session.store.dir, "conflicts");
    mkdirSync(dir, { recursive: true });
    const safe = record.key.replaceAll(/[^\w.-]/gu, "_");
    const localPath = join(dir, `${safe}.local.md`);
    const remotePath = join(dir, `${safe}.remote.md`);
    writeFileSync(localPath, record.local, "utf-8");
    writeFileSync(remotePath, record.remote, "utf-8");
    await vscode.commands.executeCommand(
        "vscode.diff",
        vscode.Uri.file(localPath),
        vscode.Uri.file(remotePath),
        `冲突：${record.key}（本地 ↔ 远端）`,
    );
}

/**
 * 冲突三选 UI（M4.5）：warning 弹窗 → 可选查看 diff 后再次选择 → 引擎执行。
 * 返回是否已解决（用户取消 = false）。
 */
export async function presentConflict(session: RemoteSession, record: ConflictRecord): Promise<boolean> {
    for (;;) {
        const selection = await showWarning(
            `「${record.key}」本地与远端均已修改（远端 revision ${record.remoteRevision}）。如何解决？`,
            [CHOICE_REMOTE, CHOICE_LOCAL, CHOICE_COPY, CHOICE_DIFF],
            { logMessage: `Conflict presented: ${record.key} (${record.resource})` },
        );
        const choice = mapChoice(selection);
        if (choice === null) return false;
        if (choice === "diff") {
            await openDiff(session, record);
            continue;
        }
        try {
            const result = await session.engine.resolveConflict(record, choice);
            logger.info(`Conflict resolved (${choice}): ${record.key} → ${result.localPath}`);
            session.notifyStateChanged();
            return true;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            logger.error(`Conflict resolution failed: ${message}`);
            await showWarning(`解决冲突失败：${message}`);
            return false;
        }
    }
}

/** 依次处理 pull 返回的全部冲突 */
export async function presentConflicts(session: RemoteSession, records: readonly ConflictRecord[]): Promise<number> {
    let resolved = 0;
    for (const record of records) {
        if (await presentConflict(session, record)) resolved++;
    }
    return resolved;
}
