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

/**
 * Remote 同步状态栏（M4.3，独立于既有 CMTX 存储状态栏）。
 * 未配置 / 已同步 / 拉取中 / 冲突数 四态；点击触发 pull（未配置时触发 connect）。
 */
export class RemoteStatusBarController implements vscode.Disposable {
    private readonly item: vscode.StatusBarItem;
    private syncing = false;

    constructor() {
        this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
        this.showDisconnected();
        this.item.show();
    }

    /** 未配置/未连接 */
    showDisconnected(): void {
        this.syncing = false;
        this.item.text = "$(plug) Remote";
        this.item.tooltip = "CMTX Remote：未连接（点击配置 endpoint + PAT）";
        this.item.command = "cmtx.remote.connect";
        this.item.backgroundColor = undefined;
    }

    /** 拉取中（旋转图标） */
    showSyncing(): void {
        this.syncing = true;
        this.item.text = "$(sync~spin) Remote";
        this.item.tooltip = "CMTX Remote：同步中…";
        this.item.command = undefined;
        this.item.backgroundColor = undefined;
    }

    /** 同步完成（conflictCount > 0 时警示底色） */
    showSynced(conflictCount: number): void {
        this.syncing = false;
        if (conflictCount > 0) {
            this.item.text = `$(warning) Remote: ${conflictCount} 冲突`;
            this.item.tooltip = "CMTX Remote：存在待解决冲突（点击拉取/查看）";
            this.item.backgroundColor = new vscode.ThemeColor("statusBarItem.warningBackground");
        } else {
            this.item.text = "$(check) Remote: synced";
            this.item.tooltip = "CMTX Remote：已同步（点击拉取最新变更）";
            this.item.backgroundColor = undefined;
        }
        this.item.command = "cmtx.remote.pull";
    }

    /** 同步失败 */
    showError(message: string): void {
        this.syncing = false;
        this.item.text = "$(error) Remote";
        this.item.tooltip = `CMTX Remote：同步失败——${message}`;
        this.item.command = "cmtx.remote.pull";
        this.item.backgroundColor = new vscode.ThemeColor("statusBarItem.errorBackground");
    }

    get isSyncing(): boolean {
        return this.syncing;
    }

    dispose(): void {
        this.item.dispose();
    }
}
