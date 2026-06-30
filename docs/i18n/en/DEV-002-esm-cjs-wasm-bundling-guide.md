---
title: DEV-002 - ESM/CJS/WASM Bundling Guide
lang: en
---

# DEV-002: ESM/CJS/WASM Bundling Guide

## 1. Core Differences Between ESM and CJS

### 1.1. Basic Comparison

| Feature        | CommonJS (CJS)                                | ES Modules (ESM)                               |
| -------------- | --------------------------------------------- | ---------------------------------------------- |
| Import syntax  | `require()`                                   | `import`                                       |
| Export syntax  | `module.exports`                              | `export`                                       |
| File identity  | `.cjs` or no `"type": "module"` in `package.json` | `.mjs` or `"type": "module"` in `package.json` |
| Module vars    | `__dirname`, `__filename`, `require`, `module` | `import.meta`, `import.meta.url`               |
| Loading        | Synchronous                                   | Asynchronous                                   |
| Node.js        | All versions                                  | v12.2+ (stable v14.13+)                        |

### 1.2. Key Changes in Node.js 22

| Feature                  | Status | Description                                     |
| ------------------------ | ------ | ----------------------------------------------- |
| `import.meta.dirname`    | Stable | Node.js 20.11+, get directory of current file   |
| `import.meta.filename`   | Stable | Node.js 20.11+, get full path of current file   |
| `require()` in ESM       | Stable | Node.js 22 stable support via `createRequire()` |
| `import.meta.resolve()`  | Stable | Resolve module paths                            |

---

## 2. Module Path Retrieval Comparison

### 2.1. Path Retrieval in CJS

```javascript
// CJS native support
console.log(__dirname); // Current file directory
console.log(__filename); // Current file full path
```

### 2.2. Path Retrieval in ESM

```javascript
// Method 1: Using import.meta.url (all Node.js ESM versions)
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Method 2: Using import.meta.dirname (Node.js 20.11+)
import { dirname } from "node:path";
const __dirname = import.meta.dirname; // Direct directory retrieval
```

### 2.3. Migration Direction Comparison

| Direction      | Difficulty | Description                                                                    |
| -------------- | ---------- | ------------------------------------------------------------------------------ |
| **CJS → ESM**  | Low to Med | Replace `__dirname` with `import.meta.dirname` or `fileURLToPath(import.meta.url)` |
| **ESM → CJS**  | Med to High| `import.meta` is not available in CJS; build-time transformation needed        |

### 2.4. Key Takeaway

> **Migrating CJS's `__dirname` to ESM is usually easier; the reverse — making ESM's `import.meta` natively available in pure CJS — is not feasible without build-time transformation or converting the module to ESM.**

---

## 3. tsdown Shims Mechanism

### 3.1. What Are Shims

Shims are compatibility code auto-injected by the build tool to ensure source code works correctly across different output formats (CJS/ESM).

### 3.2. tsdown `shims: true` Behavior

| Output Format | Auto-injected Shim                                        |
| ------------- | --------------------------------------------------------- |
| **CJS**       | `import.meta.url`, `import.meta.dirname`, `import.meta.filename` |
| **ESM**       | `__dirname`, `__filename`                                 |

### 3.3. Usage Example

**Source code (using `__dirname` uniformly):**

```typescript
import { join } from "node:path";

function locateWasmFile(): string | null {
    try {
        // with shims: true, __dirname is available in both ESM and CJS
        // - CJS: native __dirname
        // - ESM: tsdown auto-injects shim
        return join(__dirname, "../pkg/cmtx_fpe_wasm_bg.wasm");
    } catch {
        return null;
    }
}
```

**tsdown config:**

```typescript
import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts"],
    format: ["esm", "cjs"], // Dual format output
    shims: true, // Enable shims
    platform: "node",
    target: "node22",
});
```

### 3.4. Shims Notes

1. **Do not manually detect `import.meta`**: e.g. `typeof import.meta !== "undefined"`, this causes build warnings
2. **Prefer `__dirname`**: natively supported in CJS, has shim in ESM
3. **Shims are automatically tree-shaken**: unused shims do not increase bundle size

---

## 4. TypeScript Configuration Standardization

### 4.1. tsdown Replaces tsc for Production Build

In the CMTX project, `tsdown` has replaced `tsc` as the production build tool. `tsdown` is based on Rolldown (a Rust-based bundler), providing faster build speeds and more complete bundling capabilities (shims, copy, dts generation, etc.).

### 4.2. Role of tsconfig.json

`tsconfig.json` in CMTX is **only used for type checking** (`tsc --noEmit`), not for production builds. Production builds are entirely controlled by `tsdown.config.ts`.

| Purpose       | Tool            | Config File       |
| ------------- | --------------- | ----------------- |
| Type checking | `tsc --noEmit`  | `tsconfig.json`   |
| Production build | `tsdown`     | `tsdown.config.ts`|

### 4.3. Key Constraints

- `tsconfig.json`'s `module`/`moduleResolution` settings must still align with ESM/CJS output format (use `NodeNext`)
- `tsdown.config.ts` options (`format`, `shims`, `platform`, `target`) determine the final output
- Do not use `tsconfig.json`'s `outDir`/`declaration` to control build output; these are managed by tsdown

---

## 5. WASM Handling

### 5.1. WASM Support in tsdown

tsdown does not have built-in WASM handling. Two approaches:

1. **copy + runtime loading** (CMTX's current approach): Use the `copy` config to copy WASM files to `dist/`, load at runtime with `readFileSync`
2. **rolldown-plugin-wasm** (CMTX tried, now deprecated): Auto-inline or copy WASM, but does not support custom output paths

### 5.2. Comparison of WASM Approaches

| Approach                   | Pros                        | Cons                           | Use Case              |
| -------------------------- | --------------------------- | ------------------------------ | --------------------- |
| **copy + runtime loading** | Flexible, fully controllable paths | Manual path handling           | All scenarios (recommended) |
| **rolldown-plugin-wasm**   | Automatic path handling, supports inlining | No custom output path support | Simple scenarios, no path customization |

### 5.3. Recommended Approach: copy + Runtime Loading

**Config example:**

```typescript
import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts"],
    format: ["esm", "cjs"],
    shims: true,
    copy: ["pkg/cmtx_fpe_wasm_bg.wasm"],
});
```

**Loading in source:**

```typescript
import { readFileSync } from "node:fs";
import { join } from "node:path";

function locateWasmFile(): string | null {
    try {
        return join(__dirname, "../pkg/cmtx_fpe_wasm_bg.wasm");
    } catch {
        return null;
    }
}

export async function loadWASM(): Promise<void> {
    const wasmPath = locateWasmFile();
    if (wasmPath) {
        const wasmBuffer = readFileSync(wasmPath);
        await init({ module_or_path: wasmBuffer });
    }
}
```

### 5.4. WASM Handling Decision

| Scenario                          | Recommended Approach  | Reason                                         |
| --------------------------------- | --------------------- | ---------------------------------------------- |
| VS Code extension (CJS single)    | `copy + manual load`  | Fully controllable path, avoids plugin path resolution bugs |
| Dual-format library (CJS + ESM)   | `copy + runtime load` | Keep WASM file independent, flexible loading   |
| Browser app                       | `copy + runtime load` | Use `fetch()` to load WASM                     |

### 5.5. CMTX WASM Architecture

CMTX includes two WASM packages, both built with Rust + wasm-pack:

| Package                    | Function                   | Build Tool       | Output                                     |
| -------------------------- | -------------------------- | ---------------- | ------------------------------------------ |
| `@cmtx/fpe-wasm`          | FF1 format-preserving encryption | Rust + wasm-pack | `pkg/cmtx_fpe_wasm_bg.wasm` (~58KB)      |
| `@cmtx/autocorrect-wasm`  | Autocorrect spell checking | Rust + wasm-pack | `pkg/autocorrect_wasm_bg.wasm` (~2.5MB)   |

**tsdown `copy` config**: Both packages use tsdown's `copy` option to copy WASM files to the `dist/` directory:

```typescript
// fpe-wasm/tsdown.config.ts
export default defineConfig({
    copy: ["pkg/cmtx_fpe_wasm_bg.wasm"],
});

// autocorrect-wasm/tsdown.config.ts
export default defineConfig({
    copy: ["pkg/autocorrect_wasm_bg.wasm"],
});
```

**VS Code Extension Special Handling**: The VS Code extension cannot rely on WASM packages' auto-loading (`__dirname` points to the wrong path in bundled code). It must manually detect production/development mode paths and load WASM files in `extension.ts` (see section 7.3 for details).

---

## 6. Common Warnings and Solutions

### 6.1. EMPTY_IMPORT_META Warning

**Warning message:**

```
Warning: `import.meta` may not be a valid syntax with the `cjs` output format.
This `import.meta` will be replaced with an empty object (`{}`) automatically.
```

**Cause:** The source code directly uses `import.meta` syntax. When outputting CJS, tsdown emits this warning.

**Wrong approach:**

```typescript
// Do not write like this
if (typeof import.meta !== "undefined" && import.meta.url) {
    // ...
}
```

**Correct approach:**

```typescript
// Use __dirname (tsdown shims handle it automatically)
import { join } from "node:path";

function locateFile(): string | null {
    return join(__dirname, "../path/to/file");
}
```

**Config:**

```typescript
export default defineConfig({
    shims: true, // Enable shims
});
```

### 6.2. INEFFECTIVE_DYNAMIC_IMPORT Warning

**Warning message:**

```
Warning: X is dynamically imported by Y but also statically imported by Z,
dynamic import will not move module into another chunk.
```

**Cause:** The same module is imported both statically and dynamically, preventing the dynamic import from separating the module into an independent chunk.

**Wrong approach:**

```typescript
// index.ts - static export
export { builtInRules } from "./rules/built-in/index.js";

// engine.ts - dynamic import
import("./built-in/index.js").then(({ builtInRules }) => {
    // ...
});
```

**Correct approach:**

```typescript
// rules/index.ts - provide async loading function
export async function loadBuiltInRules() {
    const { builtInRules } = await import("./built-in/index.js");
    return builtInRules;
}

// engine.ts - use async loading
export async function createDefaultRuleEngine() {
    const engine = createRuleEngine();
    const builtInRules = await loadBuiltInRules();
    engine.registerMany(builtInRules);
    return engine;
}
```

### 6.3. MISSING_EXPORT Warning

**Warning message:**

```
Warning: "builtInRules" is not exported by "src/rules/index.ts".
```

**Cause:** Attempting to import a member that is not exported.

**Solution:** Ensure all imported members are correctly exported, or use async loading functions instead.

---

## 7. Project Configuration Examples

### 7.1. fpe-wasm Package (Dual-format Library)

**package.json:**

```json
{
    "name": "@cmtx/fpe-wasm",
    "type": "module",
    "main": "./dist/index.cjs",
    "module": "./dist/index.mjs",
    "exports": {
        ".": {
            "types": "./dist/index.d.ts",
            "import": "./dist/index.mjs",
            "require": "./dist/index.cjs"
        }
    },
    "files": ["dist", "README.md", "CHANGELOG.md"]
}
```

**tsdown.config.ts:**

```typescript
import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts"],
    format: ["esm", "cjs"],
    dts: true,
    clean: true,
    platform: "node",
    target: "node22",
    shims: true, // Enable shims for __dirname support
    copy: ["pkg/cmtx_fpe_wasm_bg.wasm"], // Copy WASM files to dist/pkg/
});
```

**Source code (src/index.ts):**

```typescript
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

function locateWasmFile(): string | null {
    try {
        // With shims: true, __dirname is available in both ESM and CJS
        const wasmPath = join(__dirname, "../pkg/cmtx_fpe_wasm_bg.wasm");
        if (existsSync(wasmPath)) {
            return wasmPath;
        }
        return null;
    } catch {
        return null;
    }
}
```

**Output Structure:**

```
packages/fpe-wasm/
├── pkg/                          # wasm-pack output
│   ├── cmtx_fpe_wasm.js
│   ├── cmtx_fpe_wasm_bg.wasm
│   └── cmtx_fpe_wasm.d.ts
├── dist/                         # tsdown output
│   ├── index.mjs
│   ├── index.cjs
│   ├── index.d.ts
│   └── pkg/                      # Copied WASM
│       └── cmtx_fpe_wasm_bg.wasm
```

### 7.2. rule-engine Package (Dual-format Library)

**tsdown.config.ts:**

```typescript
import { defineConfig } from "tsdown";

export default defineConfig({
    entry: {
        index: "src/index.ts",
        node: "src/node/index.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: true,
    platform: "node",
    target: "node22",
    shims: true,
});
```

**Async loading pattern (avoiding INEFFECTIVE_DYNAMIC_IMPORT):**

```typescript
// rules/index.ts
export async function loadBuiltInRules() {
    const { builtInRules } = await import("./built-in/index.js");
    return builtInRules;
}

// Do not statically export builtInRules
```

### 7.3. VS Code Extension (CJS Single Output)

**tsdown.config.ts:**

```typescript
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
    shims: false, // VS Code extension does not use shims, handles paths manually
    sourcemap: true,
    fixedExtension: false,
    deps: {
        neverBundle: ["vscode"],
        alwaysBundle: [/^@cmtx\//],
    },
});
```

**WASM loading (extension.ts):**

```typescript
import * as fs from "node:fs";
import * as path from "node:path";
import { loadWASM } from "@cmtx/fpe-wasm";

async function loadWasmExtension(context: vscode.ExtensionContext): Promise<void> {
    // Production mode path (after bundling)
    const productionPath = path.join(
        context.extensionPath,
        "dist/node_modules/@cmtx/fpe-wasm/cmtx_fpe_wasm_bg.wasm",
    );

    // Development mode path (F5 debugging)
    // context.extensionPath = /workspace/packages/vscode-extension
    // WASM file located at /workspace/packages/fpe-wasm/pkg/
    const developmentPath = path.join(
        context.extensionPath,
        "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
    );

    // Choose the existing path
    const wasmPath = fs.existsSync(productionPath)
        ? productionPath
        : fs.existsSync(developmentPath)
          ? developmentPath
          : null;

    if (wasmPath) {
        const wasmBuffer = fs.readFileSync(wasmPath);
        await loadWASM({ data: wasmBuffer });
    } else {
        console.error("WASM file not found");
    }
}
```

#### 7.3.1. VS Code Extension WASM Path Details

**Background:**

In development mode (F5 debugging) and production mode (vsce package), `context.extensionPath` points to different directories, requiring separate WASM path handling.

**Path Differences:**

| Mode                     | `context.extensionPath`                | WASM File Location                      | Relative Path                       |
| ------------------------ | -------------------------------------- | --------------------------------------- | ----------------------------------- |
| **Development (F5)**     | `/workspace/packages/vscode-extension` | `/workspace/packages/fpe-wasm/pkg/`     | `../fpe-wasm/pkg/`                  |
| **Production (vsce)**    | `/path/to/installed/extension`         | `dist/node_modules/@cmtx/fpe-wasm/`     | `dist/node_modules/@cmtx/fpe-wasm/` |

**Key Code Analysis:**

```typescript
// Development mode: go up one level from vscode-extension to packages/, then into fpe-wasm/pkg/
const developmentPath = path.join(
    context.extensionPath, // /workspace/packages/vscode-extension
    "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
);
// Result: /workspace/packages/fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm

// Production mode: WASM is bundled into dist/node_modules/@cmtx/fpe-wasm/
const productionPath = path.join(
    context.extensionPath, // /path/to/installed/extension
    "dist/node_modules/@cmtx/fpe-wasm/cmtx_fpe_wasm_bg.wasm",
);
```

**Why use `../fpe-wasm/pkg/`?**

1. `rolldown-plugin-wasm` does not support custom output path configuration
2. In development mode, WASM files are not copied to `vscode-extension/dist/`
3. The relative path navigates from `vscode-extension/` to `fpe-wasm/pkg/`
4. `path.join()` automatically normalizes `..` paths

**`fpe-wasm` package's `locateWasmFile()` behavior in bundled code:**

In the VS Code extension's bundled code, `fpe-wasm`'s `locateWasmFile()` uses `__dirname + "../pkg/"` to locate WASM. However:

- `__dirname` is obtained via `getDirname$1()`, pointing to the bundled file's directory (`vscode-extension/dist/`)
- `__dirname + "../pkg/"` would resolve to `vscode-extension/pkg/` (incorrect)
- The actual WASM file is in `packages/fpe-wasm/pkg/`

**Therefore, the VS Code extension must load WASM manually in `extension.ts` and cannot rely on `fpe-wasm`'s auto-loading.**

**Using async loading:**

```typescript
import { loadBuiltInRules, createRuleEngine } from "@cmtx/rule-engine";

export async function applyPreset(): Promise<void> {
    const engine = createRuleEngine();
    const builtInRules = await loadBuiltInRules();
    engine.registerMany(builtInRules);
    // ...
}
```

---

## 8. WASM Size and VSIX Packaging Impact

| Consideration      | Description                                                              |
| ------------------ | ------------------------------------------------------------------------ |
| VSIX package size  | WASM files (fpe-wasm ~58KB + autocorrect-wasm ~2.5MB) are bundled into VSIX |
| Loading time       | Large WASM files increase load time; lazy loading is recommended         |
| Memory usage       | WASM consumes memory after loading; be mindful of Extension Host memory limits |

---

## 9. Decision Flowcharts

### 9.1. Choosing Module Path Retrieval

```
What output format does your project need?
├── CJS only
│   └── Use __dirname (native support)
├── ESM only (Node ≥ 20.11)
│   └── Use import.meta.dirname
├── ESM only (Node < 20.11)
│   └── Use fileURLToPath(import.meta.url)
└── CJS + ESM (dual format)
    └── Use __dirname + tsdown shims: true
```

### 9.2. Choosing WASM Handling

```
Your project type?
├── VS Code extension (CJS single output)
│   └── copy + manual loading (see section 7.3)
├── Dual-format library (CJS + ESM)
│   └── copy + runtime loading (__dirname + shims: true)
└── Browser app
    └── copy + fetch runtime loading
```

### 9.3. Resolving Build Warnings

```
Warning encountered?
├── EMPTY_IMPORT_META
│   └── Switch to __dirname + shims: true
├── INEFFECTIVE_DYNAMIC_IMPORT
│   └── Switch to async loading functions (loadXxx)
└── MISSING_EXPORT
    └── Check that imported members are correctly exported
```

---

## 10. Best Practices Summary

### 10.1. Module Paths

1. **Dual format output**: use `__dirname` in source + `shims: true`
2. **Pure ESM**: use `import.meta.dirname` (Node ≥ 20.11)
3. **Pure CJS**: use `__dirname`

### 10.2. WASM Handling

1. **Extension projects**: use `copy + manual loading`, see section 7.3
2. **Library projects**: use `copy + runtime loading`

### 10.3. Dynamic Imports

1. **Avoid importing the same module both statically and dynamically**
2. **Use async loading functions** (e.g. `loadBuiltInRules()`)
3. **Load with `await` in async functions**

### 10.4. Build Config

1. **Always set `platform: "node"`** (for Node.js projects)
2. **Always set `target: "node22"`** (or your target version)
3. **Enable `shims: true` for dual-format output**

---

## 11. References

- [tsdown official docs](https://tsdown.dev/)
- [tsdown Shims docs](https://tsdown.dev/options/shims)
- [tsdown WASM support](https://tsdown.dev/recipes/wasm-support)
- [Node.js ESM docs](https://nodejs.org/api/esm.html)
- [Node.js module docs](https://nodejs.org/api/module.html)
