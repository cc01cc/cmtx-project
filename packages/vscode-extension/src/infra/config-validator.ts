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

import { ValidationResult, validateConfig as validateConfigFromAsset } from "@cmtx/asset/config";
import * as vscode from "vscode";
import type { CmtxConfig } from "@cmtx/asset/config";
import { showWarning } from "./notification.js";

/**
 * Validate CMTX configuration using @cmtx/asset validator
 */
export function validateConfig(config: CmtxConfig): ValidationResult {
    return validateConfigFromAsset(config);
}

/**
 * Show configuration validation errors in VSCode UI
 */
export async function showConfigValidationErrors(result: ValidationResult): Promise<void> {
    if (!result.hasErrors()) return;

    const errors = result.errors;
    const errorCount = errors.filter((e) => e.severity === "error").length;
    const warningCount = errors.filter((e) => e.severity === "warning").length;

    const items = errors.map((e) => ({
        label: `[${e.severity.toUpperCase()}] ${e.path}`,
        description: e.message,
        error: e,
    }));

    const selectedLabel = await showWarning(
        `Configuration has ${errorCount} errors and ${warningCount} warnings`,
        items.map((item) => item.label),
    );

    if (selectedLabel) {
        const selected = items.find((item) => item.label === selectedLabel);
        if (selected) {
            const action = await showWarning(`${selected.error.path}: ${selected.error.message}`, [
                "Edit Config",
                "Dismiss",
            ]);

            if (action === "Edit Config") {
                vscode.commands.executeCommand("cmtx.configEdit");
            }
        }
    }
}
