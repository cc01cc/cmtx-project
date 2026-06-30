---
title: VS Code Extension - Build and Package Guide
lang: en
---

# VS Code Extension - Build and Package Guide

**Document ID**: DEV-004 \
**Creation Date**: 2026-06-20 \
**Last Updated**: 2026-06-20 \
**Status**: Completed

---

## 1. Overview

Building and packaging a VS Code extension in a pnpm workspace monorepo environment involves two layers of challenges: tsdown build configuration needs to bundle all dependencies (including workspace packages and third-party packages) into a single CJS file, while vsce packaging needs to bypass its dependency checking mechanism that is incompatible with pnpm.

### 1.1. Problem Background

**vsce incompatible with pnpm**: vsce runs `npm list --production --parseable --depth=99999` to collect dependency files, but pnpm uses symlink structures instead of flat `node_modules`, causing `npm list` to falsely report many missing dependencies (e.g., `tsd-check`, `xo` etc.).

**Cross-chunk interoperability issues**: Rolldown (tsdown's underlying bundler) enables automatic code splitting by default, generating multiple chunk files. In fully self-contained scenarios like VS Code extensions, cross-chunk CommonJS require wrappers may export `undefined`, manifesting as runtime errors like `require_is_stream is not a function`.

### 1.2. Solution Overview

| Layer          | Configuration                  | Effect                                       |
|----------------|--------------------------------|----------------------------------------------|
| tsdown build   | `alwaysBundle: [/.*/]`         | Bundles all dependencies into JS             |
| tsdown build   | `manualChunks: () => "extension"` | Disables code splitting, single file output |
| vsce packaging | `--no-dependencies`            | Skips pnpm-incompatible dependency check     |
| Application    | Lazy Logger initialization     | Avoids triggering complex dependency chain on startup |

---

## 2. tsdown Build Configuration

### 2.1. Final Configuration

```typescript
// packages/vscode-extension/tsdown.config.ts
import { defineConfig } from "tsdown";
import { wasm } from "rolldown-plugin-wasm";

export default defineConfig({
    entry: {
        extension: "src/extension.ts",
    },
    plugins: [
        wasm({
            targetEnv: "node",
        }),
    ],
    format: ["cjs"],
    clean: true,
    platform: "node",
    target: "node22",
    shims: false,
    sourcemap: true,
    fixedExtension: false,
    deps: {
        onlyBundle: false,
        neverBundle: ["vscode", "node:*"],
        alwaysBundle: [/.*/],
    },
    outputOptions: {
        manualChunks: () => "extension",
    },
    copy: [
        "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
        "../autocorrect-wasm/pkg/cmtx_autocorrect_wasm_bg.wasm",
    ],
});
```

### 2.2. deps Configuration Explained

tsdown's `deps` option controls dependency bundling behavior. By default, `dependencies` and `peerDependencies` are externalized (not bundled), only `devDependencies` are bundled.

| Option          | Effect                                          | This Project Value |
|-----------------|-------------------------------------------------|--------------------|
| `alwaysBundle`  | Force bundle specified deps, even if in `dependencies` | `[/.*/]` — bundle all |
| `neverBundle`   | Explicitly mark as external, ensure not bundled | `["vscode", "node:*"]` |
| `onlyBundle`    | Allowlist, only listed dependencies are bundled | `false` — disable allowlist |

**When using `onlyBundle` you must manually include all sub-dependencies**, e.g., `tinyglobby` depends on `fdir` and `picomatch`, all three must be listed. `alwaysBundle: [/.*/]` matches all dependencies via regex, avoiding maintenance of this list.

### 2.3. Disabling Code Splitting

`outputOptions.manualChunks` overrides Rolldown's automatic code splitting behavior:

```typescript
outputOptions: {
    manualChunks: () => "extension",
}
```

**How it works**: Rolldown calls `manualChunks(id)` for each module to determine which chunk it belongs to. Returning the same string puts all modules into a single file, avoiding cross-chunk CJS require wrapper interoperability issues.

| Configuration                        | Output             | Suitability |
|--------------------------------------|--------------------|-------------|
| Default (auto-split)                 | 45+ chunk files    | ❌ Cross-chunk require errors |
| `manualChunks: () => "extension"`    | Single file        | ✅ Recommended for VS Code extensions |
| `manualChunks: id => id.includes('node_modules') ? 'vendors' : 'app'` | 2 chunks | ⚠️ Still has cross-chunk risk |

### 2.4. WASM File Handling

WASM files are not within the dependency bundling scope; they need to be copied to `dist/` via the `copy` configuration:

```typescript
copy: [
    "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
    "../autocorrect-wasm/pkg/cmtx_autocorrect_wasm_bg.wasm",
],
```

Also use the `wasm()` plugin from `rolldown-plugin-wasm` for WASM loading in the Node.js environment.

### 2.5. Build Output Structure

```
src/extension.ts
  + @cmtx/core, @cmtx/asset, @cmtx/rule-engine
  + ali-oss, tinyglobby, trash  (third-party dependencies)
  ↓ tsdown (alwaysBundle + manualChunks)
dist/
├─ extension.cjs               ← All JS dependencies bundled into single file (~5 MB)
├─ cmtx_fpe_wasm_bg.wasm       ← WASM copied via copy config
├─ cmtx_autocorrect_wasm_bg.wasm
└─ *.map                        ← Source maps
```

---

## 3. vsce Packaging Integration

### 3.1. Problem: pnpm Incompatible with vsce Dependency Check

vsce runs `npm list --production --parseable --depth=99999` during packaging to collect absolute paths of all production dependencies. But in a pnpm workspace:

- pnpm's `node_modules` uses symlinks pointing to `.pnpm/` content-addressable storage
- Workspace packages connect via relative symlinks like `../../../packages/*`
- `npm list` cannot correctly resolve these symlinks, falsely reporting many missing dev dependencies (e.g., `tsd-check`, `xo`)

```
npm error missing: tsd-check@^0.3.0, required by p-limit@2.3.0
npm error missing: xo@^0.24.0, required by p-limit@2.3.0
```

### 3.2. Solution: `--no-dependencies`

```bash
vsce package --no-dependencies
```

When using `--no-dependencies`, vsce **skips** the `getNpmDependencies()` call and **directly returns** `[cwd]` (the current extension directory), only packaging files in the extension directory (filtered by `.vscodeignore`).

### 3.3. Why It Is Safe

Because tsdown has already **bundled all runtime dependencies into `dist/extension.cjs`**. vsce does not need to collect any files from `node_modules/` — all JS code is in a single file, and WASM files copied to `dist/` via the `copy` configuration are also packaged by vsce as regular files.

### 3.4. .vscodeignore Configuration

```gitignore
# Exclude test and source files
src/**
test/**
tests/**
**/.vscode-test/**

# Exclude documentation
**/docs/**

# Exclude configuration files
scripts/**
patches/**
*.json
pnpm-lock.yaml

# Exclude type definitions
**/*.d.ts
**/*.d.cts
**/*.d.mts
```

---

## 4. Common Issues and Troubleshooting

### 4.1. Cross-Chunk require Errors

**Symptoms**: Extension startup error after installation: `TypeError: require_xxx.require_yyy is not a function`.

**Typical error message**:
```
TypeError: require_extension.require_is_stream is not a function
    at .../dist/dist-DOq8lDuz.cjs:12217:37
```

**Root cause**: Rolldown's automatic code splitting produces multiple chunks. A require wrapper in one chunk tries to access a module export defined in another chunk via `require("./extension.cjs")`, but the CJS getter is not triggered correctly.

**Diagnosis**:

```bash
# Check the number of chunks in dist/ (more than 2 is problematic)
ls -lh dist/*.cjs | wc -l

# Check for cross-chunk references
grep -rn "require_\." dist/*.cjs | grep -v "extension.cjs"
```

**Fix**: Ensure `outputOptions.manualChunks: () => "extension"` is configured (see §2.3).

### 4.2. Logger Lazy Initialization

Even with all code in a single file, the `winston` logging library's dependency chain (`winston -> is-stream`) loaded during extension startup may trigger underlying interoperability issues.

**Solution**: Use dynamic `import()` to lazily initialize the Logger, avoiding dependency chain triggering at startup:

```typescript
// extension.ts — Lazy load Logger
let loggerInitialized = false;
async function ensureLoggerInitialized(): Promise<void> {
    if (loggerInitialized) return;
    try {
        const { initLogger } = await import("@cmtx/core");
        initLogger({ silent: false });
        loggerInitialized = true;
    } catch (error) {
        console.warn(
            "Failed to initialize file logger:",
            error instanceof Error ? error.message : String(error),
        );
    }
}

export async function activate(context: vscode.ExtensionContext) {
    ensureLoggerInitialized().catch(() => { /* non-blocking */ });
    // ... rest of initialization
}
```

### 4.3. Missing Dependency Errors

**Symptoms**: `ModuleNotFoundError` at runtime.

**Diagnosis**:

```bash
# Check if extension.cjs contains the target dependency
grep -c "ali-oss" dist/extension.cjs  # Should be > 0

# If 0, check deps configuration in tsdown config
grep -A10 "deps" tsdown.config.ts
```

**Fix**: Ensure `alwaysBundle: [/.*/]` is configured correctly (see §2.2) and no external dependencies slipped through.

### 4.4. Missing WASM Files

**Symptoms**: Extension runtime error indicating WASM file not found or `loadWASM` failed.

**Diagnosis**:

```bash
# Check dist/ after build
ls -la dist/*.wasm

# Check VSIX after packaging
unzip -l *.vsix | grep wasm
```

**Fix**: Ensure the source paths in the `copy` configuration are correct and WASM files have been built beforehand via `pnpm build`.

### 4.5. Abnormal Package Size

| Symptom             | Possible Cause                                   | Action |
|---------------------|--------------------------------------------------|--------|
| VSIX > 100 MB       | `vsce package` without `--no-dependencies`, bundles entire `node_modules` | Add `--no-dependencies` |
| VSIX > 50 MB        | WASM debug symbols or source maps too large      | Check `.vscodeignore` to exclude `*.map` |
| extension.cjs > 10 MB | Bundled unnecessary dev dependencies          | Check `onlyBundle` configuration |

---

## 5. Complete Build Process

### 5.1. Build

```bash
# Using pnpm filter (recommended)
pnpm -F cmtx-vscode build

# Or using directory filter
pnpm --dir packages/vscode-extension build
```

### 5.2. Verify Build Output

```bash
# Check that JS bundle contains all dependencies
grep -c "ali-oss" packages/vscode-extension/dist/extension.cjs

# Confirm WASM files exist
node packages/vscode-extension/scripts/verify-build.mjs

# Check dist directory
ls -lh packages/vscode-extension/dist/
```

### 5.3. Package

```bash
# Standard packaging
pnpm -F cmtx-vscode package

# Stable version packaging
pnpm -F cmtx-vscode package:stable

# Pre-release version packaging
pnpm -F cmtx-vscode package:pre-release
```

### 5.4. Verify VSIX

```bash
# Check VSIX file
ls -lh cmtx-vscode-*.vsix

# View VSIX contents
unzip -l cmtx-vscode-0.1.0.vsix

# Verify extension.cjs exists and has reasonable size
unzip -l cmtx-vscode-0.1.0.vsix | grep "extension.cjs"

# Verify WASM files are packaged
unzip -l cmtx-vscode-0.1.0.vsix | grep wasm
```

### 5.5. Install and Test

```bash
# Install
code --install-extension cmtx-vscode-0.1.0.vsix

# Uninstall
code --uninstall-extension cc01cc.cmtx-vscode

# Confirm extension is activated
code --list-extensions --show-versions | grep cmtx
```

### 5.6. Publish

```bash
# Pre-release
vsce publish --no-dependencies --pre-release

# Stable release
vsce publish --no-dependencies
```

### 5.7. npm Scripts Reference

```jsonc
{
    "scripts": {
        "build": "tsdown",
        "package": "pnpm run build && node scripts/package.mjs",
        "package:stable": "pnpm run build && node scripts/package.mjs stable",
        "package:pre-release": "pnpm run build && node scripts/package.mjs prerelease",
        "publish:pre-release": "vsce publish --no-dependencies --pre-release",
        "publish:stable": "vsce publish --no-dependencies"
    }
}
```

---

## 6. Solution Comparison and Related Patches

### 6.1. Solution Comparison

| Solution                                      | Maintenance Cost | Reliability | VSIX Size  | Status |
|-----------------------------------------------|-----------------|-------------|------------|--------|
| `alwaysBundle + manualChunks + --no-dependencies` | Low         | High        | ~1.86 MB   | **Adopted** |
| Copy node_modules                             | Medium          | High        | Large      | Historical |
| vsce-pnpm (`--pnpm` flag)                     | Low             | Low         | ~1 GB      | Abandoned |
| Exclude deps then npm install                 | High            | Medium      | Uncontrollable | Abandoned |

### 6.2. ali-oss pnpm Patch

`ali-oss@6.23.0` has an internal TypeScript type import issue (missing `type` modifier), fixed via `pnpm patch` in the project root's `patches/ali-oss.patch`. See `DEV-003-ali-oss-pnpm-patch-guide.md` for details.

---

## 7. Reference Resources

- [tsdown Configuration Documentation](https://tsdown.dev/options/deps)
- [Rolldown Options - manualChunks](https://rolldown.rs/options/input)
- [vsce Official Documentation](https://github.com/microsoft/vscode-vsce)

---

## 8. Changelog

| Date       | Version | Changes                                                      | Author    |
|------------|---------|--------------------------------------------------------------|-----------|
| 2026-06-20 | 1.0.0   | Merged DEV-004/DEV-005/CHUNKING-FIX into unified build and package guide | CMTX Team |
