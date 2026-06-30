#!/usr/bin/env node

/**
 * Custom changeset publish script.
 *
 * Dispatches package publication by package name:
 *   - @cmtx/* packages → pnpm publish
 *   - cmtx-vscode      → vsce publish --no-dependencies
 *
 * Each package is published independently. Failure in one does not block others.
 */

import { execSync } from "node:child_process";

const args = process.argv.slice(2);

function publishNpm(pkgDir, pkgName) {
    console.log(`\n[publish] ${pkgName}: publishing to npm...`);
    execSync("pnpm publish", { cwd: pkgDir, stdio: "inherit" });
    console.log(`[publish] ${pkgName}: npm publish succeeded`);
}

function publishVsce(pkgDir) {
    console.log(`\n[publish] cmtx-vscode: publishing to VS Code Marketplace...`);
    execSync("vsce publish --no-dependencies", { cwd: pkgDir, stdio: "inherit" });
    console.log(`[publish] cmtx-vscode: vsce publish succeeded`);
}

function main() {
    // changeset publish passes package directories and names as arguments
    // Format: --dir=<path> --name=<name>
    const packages = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i].startsWith("--dir=")) {
            const dir = args[i].slice(6);
            const nameArg = args[i + 1];
            const name = nameArg?.startsWith("--name=") ? nameArg.slice(7) : null;
            if (name) {
                packages.push({ dir, name });
                i++; // skip --name=
            }
        }
    }

    if (packages.length === 0) {
        // Fallback: read from environment or publish all
        console.log("[publish] No package arguments provided, running default changeset publish");
        execSync("pnpm changeset publish --no-custom", { stdio: "inherit" });
        return;
    }

    let hasFailure = false;

    for (const { dir, name } of packages) {
        try {
            if (name === "cmtx-vscode") {
                publishVsce(dir);
            } else {
                publishNpm(dir, name);
            }
        } catch (err) {
            hasFailure = true;
            console.error(`[publish] FAILED: ${name} — ${err.message}`);
        }
    }

    if (hasFailure) {
        console.error("\n[publish] Some packages failed to publish. See errors above.");
        process.exit(1);
    }

    console.log("\n[publish] All packages published successfully.");
}

main();
