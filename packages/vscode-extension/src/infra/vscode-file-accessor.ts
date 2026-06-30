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

import * as fs from "node:fs/promises";
import type { FileAccessor } from "@cmtx/asset/file";
import * as vscode from "vscode";

export class VSCodeFileAccessor implements FileAccessor {
    async readText(path: string): Promise<string> {
        const doc = vscode.workspace.textDocuments.find((d) => d.uri.fsPath === path);
        if (doc) {
            return doc.getText();
        }
        return await fs.readFile(path, "utf-8");
    }

    async writeText(path: string, content: string): Promise<void> {
        const doc = vscode.workspace.textDocuments.find((d) => d.uri.fsPath === path);
        if (doc) {
            const edit = new vscode.WorkspaceEdit();
            const fullRange = new vscode.Range(
                doc.positionAt(0),
                doc.positionAt(doc.getText().length),
            );
            edit.replace(doc.uri, fullRange, content);
            await vscode.workspace.applyEdit(edit);
            return;
        }
        await fs.writeFile(path, content, "utf-8");
    }
}
