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

/**
 * add-section-numbers Rule 命令
 */

import {
    getAddSectionNumbersConfig,
    getCurrentWorkspaceFolder,
    loadCmtxConfig,
} from "../../infra/cmtx-config.js";
import { showError } from "../../infra/notification.js";
import { executeRuleCommand } from "./execute-rule.js";

export async function addSectionNumbersRuleCommand(): Promise<void> {
    const workspaceFolder = getCurrentWorkspaceFolder();
    if (!workspaceFolder) {
        await showError("Please open a workspace folder");
        return;
    }

    const config = await loadCmtxConfig(workspaceFolder);
    const sectionNumberOptions = config ? getAddSectionNumbersConfig(config) : {};

    await executeRuleCommand("add-section-numbers", sectionNumberOptions);
}
