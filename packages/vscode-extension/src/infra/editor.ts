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

export function validateEditor(languageId?: string): vscode.TextEditor | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return undefined;
    }

    if (languageId && editor.document.languageId !== languageId) {
        return undefined;
    }

    return editor;
}

export function validateMarkdownEditor(): vscode.TextEditor | undefined {
    return validateEditor("markdown");
}

export async function applyDocumentChanges(
    document: vscode.TextDocument,
    text: string,
    newText: string,
    hasChanges: boolean,
    token: vscode.CancellationToken,
): Promise<void> {
    if (hasChanges && !token.isCancellationRequested) {
        const edit = new vscode.WorkspaceEdit();
        const fullRange = new vscode.Range(
            document.positionAt(0),
            document.positionAt(text.length),
        );
        edit.replace(document.uri, fullRange, newText);
        await vscode.workspace.applyEdit(edit);
    }
}

export async function applyEditsIfNeeded(
    document: vscode.TextDocument,
    edits: vscode.TextEdit[],
    hasChanges: boolean,
    token: vscode.CancellationToken,
): Promise<void> {
    if (hasChanges && edits.length > 0 && !token.isCancellationRequested) {
        const edit = new vscode.WorkspaceEdit();
        for (const e of edits) {
            edit.replace(document.uri, e.range, e.newText);
        }
        await vscode.workspace.applyEdit(edit);
    }
}
