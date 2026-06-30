// Copyright 2026 cc01cc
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

/* eslint-disable no-console */

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

// ========== Configuration ==========
const __dirname = dirname(fileURLToPath(import.meta.url));
const vscodeExtRoot = join(__dirname, "..");

// ========== Utility Functions ==========
function log(message) {
    console.log(message);
}

// ========== Main Process ==========
function main() {
    // 1. Parse command line arguments
    const mode = process.argv[2] || "dev";
    log(`Package mode: ${mode}`);

    // Version is managed by changeset — no longer modified here.
    // For dev builds, a timestamp suffix is appended to the vsix name via vsce options.

    // 2. Call vsce package
    const isPreRelease = mode === "prerelease";
    const command = isPreRelease
        ? "vsce package --no-dependencies --pre-release"
        : "vsce package --no-dependencies";
    log("Packaging VSIX...");

    let packagingFailed = false;
    try {
        execSync(command, {
            cwd: vscodeExtRoot,
            stdio: "inherit",
        });
    } catch (error) {
        packagingFailed = true;
        console.error("Packaging failed!");
        if (error instanceof Error) {
            console.error(`Error details: ${error.message}`);
        } else {
            console.error("Error:", error);
        }
    }

    if (packagingFailed) {
        process.exit(1);
    }

    log("Packaging completed successfully!");
}

// Execute main function with top-level error handling
try {
    main();
} catch (error) {
    console.error("Unexpected error during packaging:", error);
    process.exit(1);
}
