---
title: DEV-007 - Lint Warning Fix Guide
lang: en
---

# Lint Warning Fix Guide

## 1. Overview

This document records the analysis, classification, and fixing process for lint warnings in the CMTX monorepo project. The project uses oxlint for code checking, including type-aware rules.

## 2. Warning Classification and Priority

### 2.1. High Priority (Must Fix)

| Rule                   | Count | Risk Level | Description                                |
| ---------------------- | ----- | ---------- | ------------------------------------------- |
| `no-floating-promises` | 8     | High       | Unawaited promises may cause uncaught errors |
| `no-misused-spread`    | 3     | Medium     | Spreading a class instance loses the prototype chain |
| `await-thenable`       | 1     | Medium     | Awaiting a non-Promise value is redundant |

### 2.2. Medium Priority (Should Fix)

| Rule                            | Count | Risk Level | Description                                        |
| ------------------------------- | ----- | ---------- | --------------------------------------------------- |
| `no-unused-vars`                | ~40   | Low        | Unused variables increase code noise                |
| `restrict-template-expressions` | ~15   | Medium     | Using unknown/never types in template strings is unsafe |
| `no-useless-default-assignment` | 3     | Low        | Useless default values never get used               |
| `no-base-to-string`             | 1     | Low        | Using Object's default stringification may output `[object Object]` |

### 2.3. Low Priority (Configurable to Ignore)

| Rule             | Count | Risk Level | Description                           |
| ---------------- | ----- | ---------- | -------------------------------------- |
| `unbound-method` | 59    | Low        | False positives for `vi.mocked()` in test files |

## 3. Fix Strategies

### 3.1. no-floating-promises

**Issue**: Promises that are neither awaited nor explicitly ignored may cause uncaught rejections.

**Fix**: For intentionally unawaited Promises, use the `void` prefix to explicitly ignore.

```typescript
// Before
main();

// After
void main();
```

**Applicable scenarios**:

- Entry functions (e.g., `main()`) called at the top level of a file
- Async operations in event handlers where the return value is not needed
- Fire-and-forget operations like state updates

### 3.2. no-misused-spread

**Issue**: Using the spread operator on class instances loses the prototype chain and methods.

**Fix**: Use `Object.assign()` instead of spread.

```typescript
// Before
const mockClientWithOptions = {
    ...mockClient,
    options: { bucket: "my-bucket", region: "oss-cn-beijing" },
} as unknown as AliyunOSSClient;

// After
const mockClientWithOptions = Object.assign({}, mockClient, {
    options: { bucket: "my-bucket", region: "oss-cn-beijing" },
}) as unknown as AliyunOSSClient;
```

### 3.3. restrict-template-expressions

**Issue**: Using `unknown` or `never` types in template strings is unsafe.

**Fix**:

**For `unknown` type**: Use `String()` for explicit conversion.

```typescript
// Before
console.error(`Error: ${err}`);

// After
console.error(`Error: ${String(err)}`);
```

**For `never` type**: Use `String()` directly (no `_never` variable needed).

```typescript
// Before
default: {
  const _never: never = provider;
  throw new Error(`Unsupported provider: ${_never}`);
}

// After
default:
  throw new Error(`Unsupported provider: ${String(provider)}`);
```

**For `{}` type in winston logger**: Use `JSON.stringify()`.

```typescript
// Before
const mod = module ? `[${String(module)}]` : "";

// After
const mod = module ? `[${JSON.stringify(module)}]` : "";
```

### 3.4. no-unused-vars

**Fix**:

- Remove unused imports
- Add `_` prefix to intentionally unused parameters
- Remove unused variables

```typescript
// Before
import { vi } from "vitest";
const { data, unused } = config;

// After
const { data } = config;
```

### 3.5. no-useless-default-assignment

**Issue**: Setting default values for required properties that will never be used.

**Fix**:

- If the property should be optional, modify the interface definition
- If the property is required, remove the default value

```typescript
// Before - strategy is required in the interface
interface DeleteFileOptions {
    strategy: DeletionStrategy;
}

// The default value in code is never used
const { strategy = "trash" } = options;

// After - remove the default value
const { strategy } = options;
```

```typescript
// Before - replace is a required string type
interface TextReplaceConfig {
    replace: string;
}

// After - change to optional
interface TextReplaceConfig {
    replace?: string;
}
```

### 3.6. await-thenable

**Issue**: Using await on a non-Promise value.

**Fix**: Remove the unnecessary await.

```typescript
// Before
const signedUrl = await this.client.signatureUrl(remotePath, signOptions);

// After
const signedUrl = this.client.signatureUrl(remotePath, signOptions);
```

## 4. Fix Process Experience

### 4.1. Batch Fix Strategy

- **Group by category**: Fix all warnings in the same category first, reducing context switching
- **High priority first**: Prioritize high-risk warnings
- **Verify before proceeding**: After fixing each category, run lint to validate

### 4.2. Common Pitfalls

**Pitfall 1: Accidentally removing imports that are actually used**

```typescript
// Wrong - existsSync is actually used on line 80
import { existsSync } from "fs";

// Correct - check all usage locations first
```

**Pitfall 2: \_never variable still triggers warnings**

```typescript
// Still triggers restrict-template-expressions
const _never: never = format;
throw new Error(`Unsupported: ${_never}`);

// Correct - use String() directly
throw new Error(`Unsupported: ${String(format)}`);
```

**Pitfall 3: Changing interface definitions affects downstream**

```typescript
// Check all usage locations before modifying the interface
interface TextReplaceConfig {
    replace?: string; // Changed from required to optional
}
```

### 4.3. Tool Usage Tips

**View all warnings for a specific rule**:

```bash
pnpm run lint:oxlint 2>&1 | grep -A5 "restrict-template-expressions"
```

**Count warnings by type**:

```bash
pnpm run lint:oxlint 2>&1 | grep -E "^\s*!" | sort | uniq -c | sort -rn
```

**View full lint output**:

```bash
pnpm run lint 2>&1 | head -100
```

## 5. unbound-method Warnings in Test Files

### 5.1. Problem Analysis

The `unbound-method` warning appears extensively in test files (59 instances), primarily because:

1. `vi.mocked()` returns method references
2. These methods do not depend on the `this` context
3. This is a false positive from oxlint

### 5.2. Recommended Configuration

In `.oxlintrc.json`, configure to ignore for test files:

```json
{
    "overrides": [
        {
            "files": ["**/*.test.ts", "**/tests/**/*.ts"],
            "rules": {
                "typescript-eslint/unbound-method": "off"
            }
        }
    ]
}
```

## 6. Fix Results

### 6.1. Before and After

| Metric           | Before | After               |
| ---------------- | ------ | ------------------- |
| Total warnings   | 137    | 59                  |
| High-risk        | 12     | 0                   |
| Medium-risk      | ~58    | 0                   |
| Low-risk         | ~67    | 59 (unbound-method) |

### 6.2. Final Status

- All high-risk and medium-risk warnings resolved
- Remaining 59 `unbound-method` warnings are all false positives in test files
- Type checking (typecheck) passes
- Code quality significantly improved

## 7. Affected Files

(`[history]` = existed at fix time, since deleted or moved; record only, do not look up in the current tree):

### 7.1. Core Package

- `packages/core/src/metadata.ts`
- `packages/core/src/logger.ts`
- [history] `packages/core/examples/image-replace.ts`
- [history] `packages/core/examples/image-find-all.ts`
- [history] `packages/core/examples/image-delete.ts`

### 7.2. Asset Package

- [history] `packages/asset/src/upload/pipeline.ts`
- `packages/asset/src/file/file-service.ts`

### 7.3. CLI Package

- [history] `packages/cli/src/commands/presign.ts`
- [history] `packages/cli/src/commands/upload.ts`

### 7.4. MCP Server

- `packages/mcp-server/src/server.ts`

### 7.5. Rule Engine

- `packages/rule-engine/src/rules/built-in/metadata-rules.ts`
- `packages/rule-engine/src/rules/built-in/text-rules.ts`

### 7.6. Storage Package

- `packages/storage/src/adapters/ali-oss.ts`
- `packages/storage/tests/adapters/ali-oss.test.ts`

### 7.7. VS Code Extension

- `packages/vscode-extension/src/providers/status-bar.ts`
- `packages/vscode-extension/src/extension.ts`
- `packages/vscode-extension/src/test/runTest.ts`
- `packages/vscode-extension/src/presigned-url/create-vscode-adapter.ts`

### 7.8. Other

- `packages/markdown-it-presigned-url-adapter-nodejs/src/url-signer.ts`
- `packages/markdown-it-presigned-url/src/utils/domain-matcher.ts`
- [history] `scripts/restic-backup.js`

## 8. References

- [TypeScript ESLint docs](https://typescript-eslint.io/rules/)
- [Oxlint docs](https://oxc.rs/docs/guide/usage/linter/)
- Project code standards (`AGENTS.md`)
