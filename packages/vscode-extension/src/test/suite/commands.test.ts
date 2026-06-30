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

suite("Command Integration Tests", () => {
    suiteSetup(async () => {
        await vscode.commands.executeCommand("workbench.action.closeAllEditors");
    });

    suiteTeardown(async () => {
        await vscode.commands.executeCommand("workbench.action.closeAllEditors");
    });

    test("All registered commands should be available", async () => {
        const commands = await vscode.commands.getCommands(true);

        const expectedCommands = [
            "cmtx.image.upload",
            "cmtx.image.formatToHtml",
            "cmtx.image.setWidth",
            "cmtx.image.zoomIn",
            "cmtx.image.zoomOut",
            "cmtx.configInit",
            "cmtx.clearPresignedCache",
            "cmtx.togglePresignedUrls",
            "cmtx.addSectionNumbers",
            "cmtx.removeSectionNumbers",
        ];

        for (const cmd of expectedCommands) {
            assert.ok(commands.includes(cmd), `Command ${cmd} should be registered`);
        }
    });

    test("cmtx.configInit should be available", async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes("cmtx.configInit"));
    });

    test("cmtx.togglePresignedUrls should be available", async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes("cmtx.togglePresignedUrls"));
    });

    test("Format to HTML command should be available", async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes("cmtx.image.formatToHtml"));
    });

    test("Section number commands should be registered", async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes("cmtx.addSectionNumbers"));
        assert.ok(commands.includes("cmtx.removeSectionNumbers"));
    });
});
