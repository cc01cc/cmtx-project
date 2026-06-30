---
title: DEV-003 - Using pnpm patch to Fix ali-oss Bundling Issues
lang: en
---

# DEV-003: Using pnpm patch to Fix ali-oss Bundling Issues

## 1. Problem Description

When using `tsdown` to bundle the VS Code extension (`cmtx-vscode`), the ali-oss package causes bundling errors. This is due to a TypeScript type import issue in the ali-oss source code.

## 2. Problem Analysis

### 2.1. Root Cause

The `lib/common/utils/encoder.ts` file in the ali-oss package has a type import error:

```typescript
// ali-oss/lib/common/utils/encoder.ts:1
import { THeaderEncoding } from "../../types/experimental"; // Missing type modifier
```

When bundling with `tsdown` configured with `alwaysBundle: [/.*/]`, ali-oss and its dependencies are all bundled into the output. However, the type import in ali-oss source code does not use the `type` modifier, causing the bundler to misbehave.

### 2.2. Why the type modifier is needed

In TypeScript, when an import is only used for type declarations, it should use `import type` syntax:

- `import { TypeA } from 'module'` - may be treated as a runtime import by the bundler
- `import type { TypeA } from 'module'` - explicitly tells the compiler this is only a type, no runtime code generated

For pure types like `THeaderEncoding`, using the `type` modifier prevents the bundler from processing it as a runtime dependency.

## 3. Solution: Using pnpm patch

### 3.1. Why pnpm patch

The project uses pnpm workspace for dependency management. pnpm provides a native patch mechanism:

- `pnpm patch <package>` - creates an editable patch environment
- `pnpm patch-commit <patch_dir>` - commits changes and generates patch file
- Automatically records `patchedDependencies` in `pnpm-lock.yaml`
- Automatically applies patches on every `pnpm install`

Compared to `patch-package`, pnpm patch is natively supported by pnpm, requiring no extra dependencies or postinstall scripts.

### 3.2. Complete Steps

#### 3.2.1. Step 1: Create patch environment

```bash
cd packages/vscode-extension
pnpm patch ali-oss
```

Example output:

```
Patch: You can now edit the package at:

  /workspace/node_modules/.pnpm_patches/ali-oss@6.23.0

To commit your changes, run:

  pnpm patch-commit '/workspace/node_modules/.pnpm_patches/ali-oss@6.23.0'
```

#### 3.2.2. Step 2: Modify source

Edit the file in the patch directory:

```bash
# File: /workspace/node_modules/.pnpm_patches/ali-oss@6.23.0/lib/common/utils/encoder.ts
```

Changes:

```diff
- import { THeaderEncoding } from '../../types/experimental';
+ import type { THeaderEncoding } from '../../types/experimental';
```

#### 3.2.3. Step 3: Commit patch

```bash
pnpm patch-commit '/workspace/node_modules/.pnpm_patches/ali-oss@6.23.0'
```

This will:

1. Generate patch file `patches/ali-oss.patch`
2. Update `pnpm-lock.yaml` with `patchedDependencies` record
3. Apply the patch to current `node_modules`

#### 3.2.4. Step 4: Verify patch

Check patch file:

```bash
cat patches/ali-oss.patch
```

Check pnpm-lock.yaml:

```bash
grep -A 5 "patchedDependencies" pnpm-lock.yaml
```

#### 3.2.5. Step 5: Test bundling

```bash
cd packages/vscode-extension
pnpm run build
```

## 4. Patch File Details

Generated patch file `patches/ali-oss.patch`:

```diff
diff --git a/lib/common/utils/encoder.ts b/lib/common/utils/encoder.ts
index 7476afb..bdc232b 100644
--- a/lib/common/utils/encoder.ts
+++ b/lib/common/utils/encoder.ts
@@ -1,4 +1,4 @@
-import { THeaderEncoding } from '../../types/experimental';
+import type { THeaderEncoding } from '../../types/experimental';

 export function encoder(str: string, encoding: THeaderEncoding = 'utf-8') {
```

## 5. pnpm-lock.yaml Configuration

Patch info is automatically recorded in `pnpm-lock.yaml`:

```yaml
patchedDependencies:
    ali-oss@6.23.0:
        hash: e57895c407cd4927d8a7195c1724fb3ab565c9dab56d90139193c7c69faf3175
        path: patches/ali-oss.patch
```

## 6. Team Collaboration

### 6.1. Commit to Version Control

Ensure the following files are committed:

```bash
git add patches/ali-oss.patch
git add pnpm-lock.yaml
git commit -m "fix: patch ali-oss type import error"
```

### 6.2. Other Developers

After team members pull the code, they simply run:

```bash
pnpm install
```

pnpm will automatically:

1. Read `patchedDependencies` from `pnpm-lock.yaml`
2. Find the corresponding patch file `patches/ali-oss.patch`
3. Apply the patch when installing dependencies

No additional steps required.

## 7. Lessons Learned

### 7.1. pnpm patch vs patch-package

| Feature                     | pnpm patch            | patch-package                |
| --------------------------- | --------------------- | ---------------------------- |
| Requires extra dependencies | No (pnpm native)      | Yes (requires patch-package) |
| Requires postinstall script | No (auto-applied)     | Yes (needs configuration)    |
| pnpm workspace compatibility| Perfect               | Needs extra config           |
| Patch file location         | Project root `patches/`| Package dir `patches/`       |

**Conclusion**: For pnpm projects, prefer `pnpm patch`.

### 7.2. Patch File Location

In a pnpm workspace:

- Patch files are generated in the project root `patches/` by default
- `pnpm-lock.yaml`'s `path` field records the relative path
- Ensure patch files are committed to version control

#### 7.2.1. Why Root patches/ (Not VS Code Extension Exclusive)

The root `patches/` directory may appear to be a VS Code extension-specific directory (since `.vscodeignore` excludes `patches/**`), but the `ali-oss` patch is actually **cross-package shared and relevant to multiple packages**:

| Package | Role |
|---|---|
| `@cmtx/storage` | Implements ali-oss storage adapter (core consumer) |
| `@cmtx/cli` | CLI tool (runtime dependency on ali-oss) |
| `@cmtx/mcp-server` | MCP server (runtime dependency on ali-oss) |
| `@cmtx/markdown-it-presigned-url-adapter-nodejs` | Presigned URL adapter (runtime dependency on ali-oss) |
| `cmtx-vscode` | VS Code extension (bundles ali-oss at build time) |

The root `patches/` is the correct location because:

1. **pnpm's design**: `patchedDependencies` is workspace-level config, path resolution is workspace-root-based, and the patch applies to all packages that depend on `ali-oss`
2. **Standard practice**: `pnpm patch` outputs patches to the workspace root's `patches/` by convention
3. **`.vscodeignore` excluding `patches/` does not mean "belongs to VS Code extension"**: the exclusion only means the patch file (fixing a third-party ali-oss source issue) should not be included in the `.vsix` bundle
4. **Avoids misleading**: moving to `packages/vscode-extension/patches/` would make developers think other packages (`@cmtx/storage`, `@cmtx/cli`, etc.) don't need this patch, but they do

### 7.3. Verifying Patch Application

Steps after modification:

```bash
# 1. Check if node_modules file is patched
cat node_modules/ali-oss/lib/common/utils/encoder.ts | head -5

# 2. Reinstall and verify auto-application
rm -rf node_modules
pnpm install
cat node_modules/ali-oss/lib/common/utils/encoder.ts | head -5

# 3. Run bundling to verify
pnpm run build
```

### 7.4. Updating the Patch

If the patch needs modification:

```bash
# 1. Recreate patch environment
pnpm patch ali-oss

# 2. Make changes

# 3. Commit new patch
pnpm patch-commit '/workspace/node_modules/.pnpm_patches/ali-oss@6.23.0'
```

The old patch file will be automatically updated.

### 7.5. Removing the Patch

To remove the patch:

1. Delete the `patches/ali-oss.patch` file
2. Manually edit `pnpm-lock.yaml` to remove the corresponding entry from `patchedDependencies`
3. Re-run `pnpm install`

## 8. Related Documents

- [DEV-006-vscode-publish-guide.md](./vscode-extension/DEV-006-vscode-publish-guide.md) - VS Code extension publishing guide
- [pnpm patch official documentation](https://pnpm.io/cli/patch)
- [ali-oss GitHub](https://github.com/ali-sdk/ali-oss)

## 9. Changelog

| Date       | Version | Description                                        |
| ---------- | ------- | -------------------------------------------------- |
| 2026-04-26 | 1.0     | Initial version, records ali-oss pnpm patch fix workflow |
| 2026-04-27 | 1.1     | Added patch location analysis, explains patches/ root directory rationale and cross-package sharing relationship |
