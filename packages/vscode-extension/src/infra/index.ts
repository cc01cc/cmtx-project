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

export type { CmtxConfig } from "@cmtx/asset/config";
export {
    ensureCmtxConfig,
    getAddSectionNumbersConfig,
    loadCmtxConfig,
    setupConfigListener,
} from "./cmtx-config.js";
export type { ConfigValidationError } from "@cmtx/asset/config";
export { validateConfig } from "./config-validator.js";
export { setOutputChannel as setConfigWatcherOutputChannel } from "./config-watcher.js";
export {
    applyDocumentChanges,
    applyEditsIfNeeded,
    validateEditor,
    validateMarkdownEditor,
} from "./editor.js";
export {
    confirm,
    type NotificationOptions,
    showInfo,
    showError,
    showQuickPick,
    showWarning,
} from "./notification.js";
export {
    type FileLogOptions,
    getModuleLogger,
    getUnifiedLogger,
    initFileLogging,
    ModuleLogger,
    UnifiedLogger,
} from "./unified-logger.js";
export { VSCodeFileAccessor } from "./vscode-file-accessor.js";
