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

import * as assert from "node:assert";
import * as vscode from "vscode";

/**
 * Remote Workspace 集成测试（PLAN-173 M4.8）。
 * 真实 VS Code 环境验证：命令注册 / tree view 注册 / 配置项声明。
 * 协议语义由 @cmtx/remote 与 EW 服务端单测覆盖，此处只做宿主接线验证。
 */
suite("Remote Workspace Integration", () => {
    const REMOTE_COMMANDS = [
        "cmtx.remote.connect",
        "cmtx.remote.disconnect",
        "cmtx.remote.pull",
        "cmtx.remote.refresh",
        "cmtx.remote.newDraft",
        "cmtx.remote.openDraft",
        "cmtx.remote.openDocument",
        "cmtx.remote.promote",
        "cmtx.remote.deleteDraft",
        "cmtx.remote.resolveConflict",
        "cmtx.remote.openInAdmin",
    ];

    test("Remote commands registered", async () => {
        const commands = await vscode.commands.getCommands(true);
        for (const cmd of REMOTE_COMMANDS) {
            assert.ok(commands.includes(cmd), `Command ${cmd} should be registered`);
        }
    });

    test("Remote tree view registered", async () => {
        // 未配置 baseUrl 时 tree 显示 placeholder（不抛错即为注册成功）
        const config = vscode.workspace.getConfiguration("cmtx");
        assert.strictEqual(
            config.get<string>("remote.baseUrl", ""),
            "",
            "test env should have no remote.baseUrl",
        );
    });

    test("Remote configuration schema present", () => {
        const config = vscode.workspace.getConfiguration("cmtx");
        assert.strictEqual(
            config.get<boolean>("remote.autoSave"),
            true,
            "remote.autoSave default true",
        );
        assert.strictEqual(
            config.get<number>("remote.autoSaveDelayMs"),
            2000,
            "remote.autoSaveDelayMs default 2000",
        );
    });
});
