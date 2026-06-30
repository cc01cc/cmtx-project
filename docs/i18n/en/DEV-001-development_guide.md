---
title: DEV-001 - Development Guide
lang: en
---

# DEV-001: Development Guide

This document covers the CMTX project's development environment setup, common commands, and development workflow.

## 1. Environment Requirements

- Node.js 22+ (all packages declare `>=22.0.0` in `package.json`)
- pnpm 10+ (declared in the packageManager field)
- ESM / TypeScript NodeNext

## 2. Installing Dependencies

```bash
pnpm install
```

## 3. Development Commands

```bash
# Build all packages (build artifacts are verified automatically: dist files declared in package.json must actually exist)
pnpm build

# Run tests
pnpm test

# Lint and auto-fix
pnpm lint

# Generate API documentation
pnpm run docs
```

### 3.1. Package Management

```bash
# Build a specific package
pnpm -F @cmtx/core build

# Test a specific package
pnpm -F @cmtx/core test
```

## 4. pnpm Monorepo Dependency Management

### 4.1. Strict Dependency Resolution

pnpm enables **strict dependency resolution** by default: you can only import dependencies you **directly declare**. Indirect dependencies (transitive through other packages) will not appear in your `node_modules`.

This means that when using exports across packages in a monorepo, you must explicitly declare the dependency in `package.json`, even if the package is already indirectly available through another workspace package.

### 4.2. Common Issue: Cross-package Export Type Resolution Failure

**Symptom**: A new export is added in package A, package B imports it directly, but `pnpm typecheck` reports `Module '...' has no exported member '...'`.

**Root Cause**:

1. Package B's `package.json` does not declare a direct dependency on package A
2. pnpm has not created a symlink for package A (because the dependency graph hasn't changed)
3. TypeScript resolves to the old cached version in the `.pnpm` store

**Solution**:

1. Add a direct dependency in package B's `package.json`:

   ```json
   "dependencies": {
       "@cmtx/packageA": "workspace:*"
   }
   ```

2. Clear the pnpm store cache and reinstall:

   ```bash
   rm -rf node_modules/.pnpm/@cmtx+packageA*
   pnpm install
   ```

3. Verify type resolution:

   ```bash
   pnpm --filter @cmtx/packageB typecheck
   ```

### 4.3. Preventive Recommendations

- **Always declare dependencies explicitly**: if you use a package, declare it
- **After adding cross-package exports**: check that all packages directly using that export have declared the dependency
- **CI check**: run `pnpm ls --recursive` to check for undeclared dependencies

## 5. Project Structure

```
cmtx-project/
├── packages/                    # Feature packages
│   ├── core/                   # Core document processing (images + metadata)
│   ├── storage/                # Object storage adapters
│   ├── asset/                  # Asset management (upload, transfer, download, delete)
│   ├── template/               # Template rendering engine
│   ├── rule-engine/            # Rule engine, content transformation, cross-platform adaptation
│   ├── ai/                     # AI capabilities: Slug generation, content validation
│   ├── fpe-wasm/               # FF1 format-preserving encryption (WASM)
│   ├── autocorrect-wasm/       # Text autocorrection (WASM)
│   ├── cli/                    # Command-line tool
│   ├── mcp-server/             # MCP server
│   ├── vscode-extension/       # VS Code extension
│   ├── markdown-it-presigned-url/           # Markdown-it presigned URL plugin
│   └── markdown-it-presigned-url-adapter-nodejs/  # Node.js signing adapter
├── docs/                       # Project documentation
│   └── i18n/zh-Hans/           # Simplified Chinese documentation set
├── scripts/                    # Build and release scripts
```

## 6. Development Workflow

1. Develop on the `internal/develop` branch
2. Development: keep ESM, strict types, follow existing code style
3. Verification: run at least `pnpm lint` and `pnpm test`
4. Commit messages: use concise verbs, clearly scope (e.g. feat(core), fix(upload), docs(cli))
5. Create changeset: record change intent (package + bump type + description)

## 7. Code Style

- TypeScript strict mode, NodeNext module resolution
- Use `.js` extension in source imports (NodeNext build requirement)
- Markdown tables use space-separated pipes, blank lines around headings and lists
- Naming conventions: see [DEV-013 §1](./DEV-013-api-conventions.md)

## 8. Application Layer Operation Modes

The application layer (CLI / VS Code / MCP Server) has two modes when operating on Markdown images.

**The core distinction is not "whether a file path is passed in", but what the passed path points to and what the tool does with it.**

### 8.1. Text Mode

CLI and VS Code use Text Mode. The passed path points to a **Markdown file**. The tool reads its text content, parses `![alt](path)` to extract image paths, performs the operation, and writes back. The workflow is "content transformation":

```
Markdown text → extract image paths → upload/download/delete → replace references in text → write back
```

- The tool needs to **discover** image references from text
- After upload, **replace** with remote URL
- Write back to file

**Specific behavior**:

| Tool | Path Target | Scope |
|------|-------------|-------|
| CLI `upload <filePath>` | `.md` file | Reads entire file content |
| CLI `download <file>` | `.md` file | Reads entire file content |
| VS Code `uploadSelected` | Editor selection | Reads selection text |
| VS Code `rule.upload-images` | Editor file | Reads entire file content |
| VS Code `delete` | Editor cursor line | Reads cursor line |

**VS Code reads editor text (including unsaved changes) is a reasonable implementation choice**, but not the primary reason. Even if the file is saved, Text Mode is still needed to complete the "discover → upload → replace" workflow.

### 8.2. File Path Mode

Some MCP Server tools use File Path Mode. The passed path points directly to the **image file itself**. The tool operates directly on that image without needing to discover it from Markdown text.

**Specific behavior**:

| Tool | Path Target | Description |
|------|-------------|-------------|
| `delete.safe` / `delete.force` | Image file | Directly passes `imagePath` parameter |
| `find.filesReferencingImage` / `find.referenceDetails` | Image file | Directly passes `imagePath` parameter |

**Reason**: The AI Agent already knows which image to operate on, so passing the path directly suffices.

**Note**: MCP Server's upload/transfer tools still use Text Mode, because the passed path points to a `.md` file:

| Tool | Path Target | Mode |
|------|-------------|------|
| `upload.run` / `upload.preview` | Directory (scan `.md` files) | Text Mode |
| `transfer.execute` / `transfer.analyze` | `.md` file | Text Mode |

## 9. WASM Packaging Guide

### 9.1. @cmtx/fpe-wasm Package

This package implements the NIST SP 800-38G FF1 format-preserving encryption algorithm in Rust, running in Node.js and browser environments via WASM.

**Build Process:**

1. **WASM Build** (requires Rust toolchain)

    ```bash
    # Enter fpe-wasm package directory
    cd packages/fpe-wasm

    # Build WASM (generates pkg/ directory)
    pnpm run build:wasm
    ```

2. **TypeScript Packaging** (using tsdown)

    ```bash
    # Build TypeScript (copies WASM to dist/)
    pnpm run build
    ```

**Output Structure:**

```
packages/fpe-wasm/
├── pkg/                          # wasm-pack output (source files)
│   ├── cmtx_fpe_wasm.js
│   ├── cmtx_fpe_wasm_bg.wasm
│   └── cmtx_fpe_wasm.d.ts
├── dist/                         # tsdown output (published to npm)
│   ├── index.mjs                 # ESM entry
│   ├── index.cjs                 # CJS entry
│   ├── index.d.ts                # Type definitions
│   └── pkg/                      # Copied WASM files
│       └── cmtx_fpe_wasm_bg.wasm
```

**WASM Handling in VS Code Extension:**

The VS Code extension uses `rolldown-plugin-wasm` to automatically handle WASM files:

```typescript
// vscode-extension/tsdown.config.ts
import { wasm } from "rolldown-plugin-wasm";

export default defineConfig({
    plugins: [wasm({ targetEnv: "node" })],
    // ...
});
```

After packaging, the WASM file is located at: `dist/node_modules/@cmtx/fpe-wasm/cmtx_fpe_wasm_bg.wasm`

**Development Notes:**

- After modifying Rust source, re-run `pnpm --filter @cmtx/fpe-wasm build`
- Development mode (F5) uses WASM directly from `packages/fpe-wasm/pkg/`
- Production mode (vsce package) uses the bundled WASM

## 10. Versioning and Releases

- After the initial release, each package will have independent version numbers and update cycles
- Release scope: @cmtx/* (public by default)
- Changelog: each package has its own CHANGELOG.md, following the Keep a Changelog format

## 11. Documentation Requirements

- Each package should include a README.md describing functionality, usage, and API
- Major features should be recorded in CHANGELOG.md

## 12. Issue Feedback

- Issue tracker: <https://github.com/cc01cc/cmtx-project/issues>
- Reproduction steps, logs, or minimal reproduction examples are welcome

## 13. Related Documents

- [Contributing Guide](./CONTRIBUTING.md) - detailed contribution process and code standards
- [Pre-publish Validation and Quality Gates Guide](./DEV-005-publish-validation.md) - package release validation standards
