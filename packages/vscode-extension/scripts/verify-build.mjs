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

/**
 * Post-build verification script
 * Checks that all required files exist
 */

import { existsSync } from "fs";

const files = [
    "./dist/extension.cjs",
    "./dist/cmtx_fpe_wasm_bg.wasm",
    "./dist/cmtx_autocorrect_wasm_bg.wasm",
];

console.log("🔍 Verifying extension build...");

let hasError = false;
for (const file of files) {
    if (!existsSync(file)) {
        console.error("❌ Missing:", file);
        hasError = true;
    } else {
        console.log("✅ Found:", file);
    }
}

if (hasError) {
    console.error("");
    console.error("❌ Build verification failed");
    process.exit(1);
}

console.log("");
console.log("✅ Build verification passed");
process.exit(0);
