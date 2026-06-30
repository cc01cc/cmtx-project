---
title: DEV-013 - CMTX Function and API Design Conventions
lang: en
---

# DEV-013: CMTX Function and API Design Conventions

> Defines CMTX project function and API design conventions, covering naming conventions, parameter design, return types, error handling, export strategy, cross-package principles, Service design, CLI commands, JSDoc comments, and Review Checklist.

## 1. Overview and Scope

### 1.1. Layered Structure

This document has three layers:

- **Part 1 (§1-§4): General Function Conventions**. Applies to all functions, whether publicly exported or not. Naming, parameters, return types, error handling.
- **Part 2 (§5-§9): API Conventions**. Additional rules for public exports. Export strategy, cross-package principles, Service design, CLI commands, JSDoc.
- **Part 3 (§10): Review Checklist**. Covers all dimensions from Part 1 + Part 2.

### 1.2. Hierarchy

- **Part 1 rules** — APIs must comply (because APIs are themselves public combinations of functions/types/classes)
- **Part 2 rules** — Internal functions do not need (`@internal` tags, export strategy, etc. are only relevant for public exports)

---

## 2. Part 1: General Function Conventions

### 2.1. §1 Naming Conventions

#### 1.1. Function Parameter Naming

**Rule**: Config parameters uniformly use `options`

```typescript
// [OK] Correct
function filterImages(markdown: string, options?: FilterImagesOptions): ImageMatch[]
function uploadFile(options: UploadOptions): Promise<UploadResult>

// [FAIL] Wrong
function filterImages(markdown: string, opts?: FilterImagesOptions)  // Do not use opts
function uploadFile(config: UploadOptions)  // Do not use config
function uploadFile(params: UploadOptions)  // Do not use params
```

#### 1.2. Type Naming

**Rule**:
- Function option types: `XxxOptions`
- Result types: `XxxResult`
- Service config: `XxxConfig`
- Do not use `I` prefix
- Do not use abbreviations (`Res` → `Result`, `Cfg` → `Config`)

```typescript
// [OK] Correct
interface FilterImagesOptions { }
interface UploadResult { }
interface UploadServiceConfig { }

// [FAIL] Wrong
interface IFilterImagesOptions { }  // Do not use I prefix
interface FilterConfig { }  // Function options should not use Config
interface UploadRes { }  // Do not use abbreviations
```

#### 1.3. Property Naming

**Rule**: Uniformly use camelCase

```typescript
// [OK] Correct
interface CosAdapterConfig {
  bucket: string;
  region: string;
}

// [FAIL] Wrong
interface CosAdapterConfig {
  Bucket: string;  // Do not use PascalCase
  Region: string;
}
```

**Exception**: When interacting with external SDKs, map internally and expose camelCase externally.

#### 1.4. Function Naming

**Rule**:

1. **Verb + Noun**: Function names start with a verb, followed by the operation object
   ```typescript
   // [OK] Correct
   function filterImages(markdown: string, options?: FilterImagesOptions): ImageMatch[]
   function parseImages(text: string): ParsedImage[]
   function addSectionNumbers(markdown: string, options?: SectionNumbersOptions): SectionNumbersResult

   // [FAIL] Wrong — missing verb
   function imagesFilter(markdown: string)  // noun first
   function markdownSectionNumbers(markdown: string)  // starts with operation object
   ```

2. **Length limit**: Function names should not exceed 20 characters (exceeding requires review)
   ```typescript
   // [OK] ≤20 characters
   function formatMarkdownImage(options: FormatMarkdownImageOptions): string   // 19
   function generateCounterValue(value: number, config?: CounterValueConfig): string  // 20
   function removeSectionNumbers(markdown: string, options?: SectionNumbersOptions): SectionNumbersResult  // 20

   // [FAIL] >20 characters — needs shortening
   function convertMarkdownImageToHtml(...)  // 26 → should be toHtmlImage(11)
   ```

3. **Symmetric pairs**: Opposite operations use symmetric prefixes
   ```typescript
   // [OK] Correct
   addSectionNumbers / removeSectionNumbers
   encryptString / decryptString

   // [FAIL] Wrong
   addSectionNumbers / deleteSectionNumbers  // add/remove asymmetric
   loadWASM / checkWasmLoaded  // should be loadWASM / isWasmLoaded
   ```

4. **Direction markers**: Format conversion uses `{source}To{target}` or `to{target}{object}`, with direction marker first
   ```typescript
   // [OK] Correct — direction marker
   function toHtmlImage(markdown: string, attrs?: Record<string, string>): string

   // [FAIL] Wrong — direction marker after
   function convertMarkdownImageToHtml(markdown: string)  // "convert" + full description → too long
   ```

5. **Unified verb table**: Same semantics use same verbs, no mixing

   | Semantic | Verb | Example |
   |----------|------|---------|
   | Filter | `filter` | `filterImages` |
   | Parse | `parse` | `parseImages`, `parseYamlFrontmatter` |
   | Format (from structured data) | `format` | `formatMarkdownImage`, `formatHtmlImage` |
   | Convert format | `to` | `toHtmlImage` |
   | Extract | `extract` | `extractFrontmatter`, `extractSectionHeadings` |
   | Add | `add` / `create` | `addSectionNumbers`, `createFF1Cipher` |
   | Remove | `remove` / `delete` | `removeSectionNumbers`, `deleteFrontmatterFields` |
   | Update | `update` | `updateImageRefs` |
   | Set | `set` | `setImageDimensions` |
   | Check | `is` / `has` | `isWebSource`, `isWasmLoaded` |

```typescript
// Use camelCase internally, map to SDK's PascalCase
class TencentCOSAdapter {
  constructor(config: CosAdapterConfig) {
    this.sdkConfig = {
      Bucket: config.bucket,  // internal mapping
      Region: config.region,
    };
  }
}
```

---

### 2.2. §2 Parameter Design

#### 2.1. Config Parameters Use options Object

**Rule**: If a function has 2 or more optional/config parameters, wrap them into a single options object. (SPRINT-015 DECISION-004)

```typescript
// [OK] Correct
function uploadFile(options: UploadOptions): Promise<UploadResult>

// [FAIL] Wrong (when more than 2 parameters)
function uploadFile(
  filePath: string,
  prefix?: string,
  overwrite?: boolean,
  concurrency?: number,
): Promise<UploadResult>
```

#### 2.2. Parameter Order

**Rule**: Required parameters first, options object last.

```typescript
function filterImages(markdown: string, options?: FilterImagesOptions): ImageMatch[]
//                   ↑ required         ↑ optional config
```

#### 2.3. Service Constructor Uses Unified config Object

**Rule**: All Service classes use `constructor(config: ServiceConfig)` pattern. Logger must be nested inside config. (SPRINT-015 DECISION-001)

```typescript
// [OK] Correct
class UploadService {
  constructor(config: UploadServiceConfig) {
    // config contains all dependencies, including optional logger
  }
}

// [FAIL] Wrong
class UploadService {
  constructor(config: UploadServiceConfig, logger?: Logger)  // logger should be nested in config
}
```

---

### 2.3. §3 Return Types

#### 3.1. Standard Result Fields

**Rule**: Operation result types uniformly use the following fields. (SPRINT-015 DECISION-002)

| Field | Type | Description |
|-------|------|-------------|
| `succeeded` | `number` | Success count |
| `failed` | `number` | Failure count |
| `skipped` | `number` | Skipped count |
| `content` | `string` | Processed content (optional) |
| `errors` | `Error[]` | Error details (optional) |

```typescript
// [OK] Correct
interface UploadResult {
  succeeded: number;
  failed: number;
  skipped: number;
  content?: string;
  errors?: Error[];
}

// [FAIL] Wrong
interface UploadResult {
  uploaded: number;   // Do not use uploaded
  success: number;    // Do not use success
  transferred: number; // Do not use transferred
}
```

#### 3.2. Extended Result Types

**Rule**: Extend from standard fields with specific fields.

```typescript
interface UploadResult extends OperationResult {
  uploads: { original: string; newUrl: string }[];
}

interface DownloadResult extends OperationResult {
  downloads: { original: string; localPath: string }[];
}
```

#### 3.3. Return Type Ergonomics (P5)

**Rule**: When a function's return value requires frequent pattern-based checks (null-check, formatting, iteration), consider wrapping it in a result class. But don't over-engineer simple scenarios (like `filterImages` returning an image list, consumer only needs `.map()`). (From SPRINT-009 P5)

```typescript
// [OK] Use result class when frequent pattern checks are needed
interface ValidationResult {
  valid: boolean;
  errors: ConfigValidationError[];
  hasFatal(): boolean;
  format(): string;
}

// [OK] Simple list scenarios return array directly
function filterImages(markdown: string, options?: FilterImagesOptions): ImageMatch[]
```

---

### 2.4. §4 Error Handling

#### 4.1. Error Types

**Rule**: Use custom error types, extend `Error`.

```typescript
class CmtxError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'CmtxError';
  }
}
```

#### 4.2. Error Codes

**Rule**: Use constants with uppercase letters and underscores.

```typescript
const ERROR_UPLOAD_FAILED = 'UPLOAD_FAILED';
const ERROR_DOWNLOAD_FAILED = 'DOWNLOAD_FAILED';
```

---

## 3. Part 2: API Conventions

### 3.1. §5 Export Strategy

#### 5.1. Primary Export with Secondary Support (Function API First)

**Rule**: Function APIs are the primary export (default), Service APIs are secondary (optional, only needed for Rule system consumers). (From ADR-011)

Each package's public entry (`src/index.ts`) should expose pure function APIs by default. Service interfaces are only provided when there are consumers like the Rule engine that need runtime polymorphism.

```typescript
// [OK] Function API is the primary export
export { filterImages, updateImageRefs } from "./filter.js";
export { type ImageMatch, type ReplaceOptions } from "./types.js";

// Service API as secondary export (only when needed)
export { createUploadService, type UploadService } from "./services/upload-service.js";
```

#### 5.2. Avoid Unnecessary re-exports

**Rule**: When re-exporting types from lower-level packages, confirm there are actual consumers. SPRINT-010 RQ-014 showed that most re-exports have zero consumers. (From SPRINT-010)

```typescript
// [FAIL] Zero-consumer re-export
export type { IStorageAdapter } from "@cmtx/storage";  // Consumers import from @cmtx/storage directly
export type { UploadService } from "@cmtx/asset";       // Same
```

#### 5.3. Privatize APIs with @internal + Stop Barrel Export

**Rule**: Privatized APIs must not only add `@internal` to JSDoc, but also remove the export from the barrel (`index.ts`).

```typescript
// [OK] Correct: @internal + no export
/** @internal */
export class ServiceRegistryImpl { ... }  // Export kept for in-package testing, but not in index.ts

// [FAIL] Wrong: only @internal tag
/** @internal */
export class ServiceRegistryImpl { ... }  // Still exported from index.ts
```

#### 5.4. Avoid Zero-consumer Exports

**Rule**: Before adding a new export, confirm there are consumers outside the package. Use `scripts/api-surface.sh` to check. (From SPRINT-010 experience)

#### 5.5. Sub-path Explicit Exports (P10)

**Rule**: Sub-path index files should explicitly list exports. `export *` is prohibited. Each sub-path should have a clear consumer story. (From SPRINT-009 P10)

```typescript
// [OK] Correct: explicitly listed
export { createDownloadService } from "./download-service.js";
export type { DownloadOptions } from "./types.js";

// [FAIL] Wrong
export * from "./download-service.js";
export * from "./types.js";
```

#### 5.6. Backward Compatibility and Version Strategy

- Current version is in `0.x` development phase, major bumps are prohibited
- Breaking changes use minor versions (e.g., `0.1.0` → `0.2.0`)
- Regular updates (new features, bug fixes, internal optimizations) use patch (e.g., `0.1.0` → `0.1.1`)
- `0.x` phase does not retain deprecated APIs, nor require migration docs
- Breaking changes are only recorded in changelog for consumer reference

#### 5.7. Deprecated API Handling (P6)

**Rule**: When marking `@deprecated`, must also plan the removal time, remove in the next release window. Do not keep forwarding aliases. (From SPRINT-009 P6)

```typescript
/**
 * @deprecated Use filterImages(markdown, options) instead.
 * The logger parameter is now part of FilterImagesOptions.
 * Remove in next minor version.
 */
export function filterImages(
  markdown: string,
  options?: ImageFilterOptions,
  logger?: Logger
): ImageMatch[] {
  return newFilterImages(markdown, { ...options, logger });
}
```

---

### 3.2. §6 Cross-package Design Principles

The following principles guide API positioning and design across the project, ensuring reasonable responsibility boundaries, type ownership, and dependency direction for cross-package APIs.

#### 6.1. P1: Package Scope Awareness

**Rule**: Symbol names should not repeat domain context already expressed by the package/module name. (From SPRINT-009 P1)

```typescript
// [OK] All functions in @cmtx/core already operate in "text processing" context
function filterImages(markdown: string, options?: ImageFilterOptions)

// [FAIL] Should not add InText suffix
function filterImagesInText(...)  // Package name "core" already implies text processing
```

#### 6.2. P2: Unified Naming Conventions

**Rule**: Use consistent naming patterns across the project. Same roles in different packages should use the same naming patterns. (From SPRINT-009 P2)

| Role | Pattern | Example |
|------|---------|---------|
| Service class | `{Verb}Service` | `DownloadService`, `UploadService` |
| Factory function | `create{Verb}{Role}` | `createDownloadService` |
| Builder | `{Domain}Builder` / `{Domain}ConfigBuilder` | `TransferConfigBuilder` |

#### 6.3. P3: Layer Disambiguation

**Rule**: Similar concepts at different layers must have distinguishable names. Orchestration layer uses high-level abstract names, sub-module layers use more specific names. (From SPRINT-009 P3)

#### 6.4. P4: Unified Instantiation Pattern

**Rule**: Same-layer objects of the same type use a unified instantiation approach. Prefer factory functions `create{Verb}Service(config)`, avoid mixing factory functions and `new`. (From SPRINT-009 P4)

#### 6.5. P5: Return Type Ergonomics

See §3.3. This principle applies to both function design and cross-package API design. (From SPRINT-009 P5)

#### 6.6. P6: No Deprecated Residue

See §5.7. When marking `@deprecated`, must also plan the removal time, remove in the next release window. (From SPRINT-009 P6)

#### 6.7. P7: API Ownership Follows Layer Responsibilities

**Rule**: API ownership is determined by operation type. Layer responsibilities are as follows: (From SPRINT-009 P7)

| Layer | Package | Responsibility | Example |
|-------|---------|----------------|---------|
| Foundation | `@cmtx/core` | Pure in-memory operations, no file IO or external resources | Regex matching, text replacement, YAML parsing, Luhn algorithm |
| Template | `@cmtx/template` | Template rendering | Template string processing |
| Storage | `@cmtx/storage` | Object storage adapters | OSS/COS upload/download, signed URLs |
| Orchestration | `@cmtx/asset` | File IO, external resource orchestration, multi-step workflows | Image download/upload/transfer, config loading |
| Engine | `@cmtx/rule-engine` | Rule engine orchestration | Preset execution, batch processing |

- core APIs should not be in asset, asset's IO APIs should not be in core
- Lower-layer packages (core/template/storage) must not depend on upper-layer packages (asset/rule-engine)
- Violation examples: `@cmtx/core` should not contain `fs.readFile`, `@cmtx/rule-engine` should not contain OSS upload logic

#### 6.8. P8: Eliminate Duplicate Implementations

**Rule**: Consumers must import from the source package or delegate to the source package, not maintain independent copies. (From SPRINT-009 P8)

**Example**: vscode-extension's `env-substitution.ts` and `image-processor.ts` were duplicate copies of asset and core respectively.

#### 6.9. P9: Internal Type Hygiene

**Rule**: Do not export implementation details. Before adding a new export, ask whether external consumers need this type. (From SPRINT-009 P9)

#### 6.10. P10: Sub-path API Design

See §5.5. (From SPRINT-009 P10)

---

### 3.3. §7 Service Design Conventions

#### 7.1. Factory Function Pattern

**Rule**: Services are created through factory functions, not directly via `new`. (SPRINT-015 DECISION-001)

```typescript
// [OK] Correct
const uploadService = createUploadService({ adapter, prefix });
const counterService = createCounterService({ initialValue: 0 });

// [FAIL] Wrong
const uploadService = new UploadService(adapter, prefix);
```

#### 7.2. Logger Injected via config

**Rule**: Logger is injected through the config object, not as a constructor parameter or global singleton. (SPRINT-015 DECISION-005)

```typescript
interface UploadServiceConfig {
  adapter: IStorageAdapter;
  logger?: Logger;  // optional, defaults to dummyLogger
}
```

#### 7.3. Service vs Function API Boundary

**Rule**: Function API is preferred; Service API is an optional supplement.

Service interfaces are only provided when callers need runtime polymorphism (e.g., Rule engine getting services via `services.get<T>()`). CLI and MCP Server should prefer function APIs. (From ADR-011 + ANALYSIS-005)

---

### 3.4. §8 CLI Command Conventions

#### 8.1. Command Options Definition

**Rule**: All command options are defined in `types/cli.ts`, must extend `GlobalOptions`.

```typescript
// types/cli.ts
export interface UploadCommandOptions extends GlobalOptions {
  // specific options
}

// commands/image/upload.ts
import type { UploadCommandOptions } from '../../types/cli.js';

export async function handler(options: UploadCommandOptions): Promise<void> {
  // implementation
}
```

#### 8.2. Handler Parameter Naming

**Rule**: Use `options`, consistent with function parameter naming conventions.

```typescript
// [OK] Correct
export async function handler(options: UploadCommandOptions): Promise<void>

// [FAIL] Wrong
export async function handler(argv: UploadCommandOptions)  // use argv
```

#### 8.3. Avoid Property Conflicts

**Rule**: Different semantic properties use different names.

```typescript
// [OK] Correct
interface FormatCommandOptions extends GlobalOptions {
  outputPath?: string;  // output file path
}

// [FAIL] Wrong
interface FormatCommandOptions extends GlobalOptions {
  output?: string;  // conflicts with GlobalOptions.output (OutputFormat)
}
```

---

### 3.5. §9 JSDoc Comment Conventions

#### 9.1. Public Exports — Must Have Complete JSDoc

**Rule**: All public APIs exported from `index.ts` (functions, classes, interfaces, types) must include `@param`, `@returns`, `@example`.

```typescript
/**
 * Filter images in Markdown text
 * @param markdown - Markdown text
 * @param options - Filter options
 * @returns List of matched images
 * @example
 * ```typescript
 * const images = filterImages("# Hello\n\n![alt](img.png)");
 * // → [{ src: "img.png", alt: "alt" }]
 * ```
 */
export function filterImages(
  markdown: string,
  options?: FilterImagesOptions
): ImageMatch[];
```

#### 9.2. Internal Functions — At Least One Line Description

**Rule**: Internal functions and types that are not publicly exported should have at least one line of functional description.

#### 9.3. @internal — Privatize + Stop Barrel Export

**Rule**: When marking `@internal`, must also remove the export from the barrel (`index.ts`). Adding only the tag without removing the export is a convention violation.

#### 9.4. @deprecated — Specify Alternatives

**Rule**: When marking `@deprecated`, must provide migration instructions, including the alternative function name and removal plan.

```typescript
/**
 * @deprecated Use filterImages(markdown, options) instead.
 * Remove in next minor version.
 */
```

#### 9.5. New Public APIs Must Sync to API Docs

**Rule**: After adding a new public export, the corresponding package's API documentation under `docs/api/` must be updated with signature, parameter table, return value, and example. README only shows representative APIs, full sync not required. TypeDoc comments should be complete, including at minimum function description and parameter description. (From DEV-001 §12)

---

## 4. Part 3: Review

### 4.1. §10 Review Checklist

Check each item during code review.

#### 10.1. Function Dimension (Part 1)

- [ ] Parameters use `options` naming (if there are config parameters)
- [ ] Types use `XxxOptions` / `XxxResult` / `XxxConfig`, no I prefix or abbreviations
- [ ] Properties use camelCase
- [ ] Parameter order: required first, options last
- [ ] Service constructor uses unified config object, logger nested in config
- [ ] Result types use `succeeded/failed/skipped` standard fields
- [ ] Error handling: extend Error, error codes uppercase+underscore
- [ ] Function name ≤ 20 characters (exceeding requires review)
- [ ] Same-provider naming prefix is uniform (`AliyunCredentials` + `AliyunOSSAdapter`, not `Ali`)
- [ ] Same-type entity prefix is symmetric (`TencentCOSAdapter` + `TencentCOSAdapterConfig`)
- [ ] Cross-package same-concept APIs are symmetric (fpe-wasm ↔ autocorrect-wasm loading approach, type exports should be consistent)

#### 10.2. API Dimension (Part 2)

- [ ] Does the new public export have consumers outside the package? (run `api-surface.sh` to check)
- [ ] Are there unnecessary re-exports?
- [ ] For privatized APIs, is `@internal` added AND barrel export stopped? (both must be done)
- [ ] Do `@public` / `@internal` annotations match barrel exports?
- [ ] For deprecated APIs, is `@deprecated` marked with alternative noted?
- [ ] After adding new features, are there old APIs in the same module that can be cleaned up?
- [ ] After cross-package migration, are original callers updated?
- [ ] Sub-paths prohibit `export *`
- [ ] Does the new export follow P1-P10 principles?
- [ ] Do CLI command options extend GlobalOptions, handler parameter using `options`?

#### 10.3. JSDoc Dimension (§9)

- [ ] Do publicly exported APIs include complete `@param`, `@returns`, `@example`?
- [ ] Are new/removed public APIs synchronized to `docs/api/` corresponding docs?
- [ ] Running `node scripts/check-api-docs-sync.mjs` shows no SIGNATURE warnings?

#### 10.4. Automated Check Tools

**Consumer Check** — `bash scripts/api-surface.sh [package]`

Check whether each package's barrel exports have consumers outside the package. Zero-consumer exports should be evaluated for `@internal` marking or removal.

Example:
```bash
bash scripts/api-surface.sh core      # check only @cmtx/core
bash scripts/api-surface.sh           # check all packages
```

**Document Sync Check** — `node scripts/check-api-docs-sync.mjs [package]`

Check hand-written `docs/api/*.md` docs against code for synchronization, covering:

| Report Marker | Meaning | Handling |
|---------------|---------|----------|
| `[MISSING]` | Public export in code but not in docs | Add to docs |
| `[STALE]` | Exists in docs but no longer in code | Clean up docs |
| `[SIGNATURE]` | Function parameter names differ between docs and code | Fix docs signature |

Example:
```bash
node scripts/check-api-docs-sync.mjs core   # check only @cmtx/core
node scripts/check-api-docs-sync.mjs        # check all packages
```

**Consumer Investigation Tips**:

```bash
# Confirm if a symbol has cross-package consumers (exact import statement match)
grep -rl --include='*.ts' \
  "import[^;]*\bFoo\b[^;]*from\s*['\"]@cmtx/xxx['\"]" \
  packages/ | grep -v "packages/xxx/"

# List all imported symbols from a package (global view)
grep -roh 'from "@cmtx/core"[^;]*' packages/ \
  | grep -v "packages/core/" \
  | grep -oP '\{\s*\K[^}]+' | tr ',' '\n' | sed 's/^ *//' | sort -u
```

**Dead API Investigation Workflow**:

For zero-consumer exports reported by `api-surface.sh`, follow these steps to determine whether to mark `@internal` or remove:

1. **In-package references**: Confirm if only defined file and barrel reference it, with no other callers
   ```bash
   grep -rn '\bFoo\b' packages/xxx/src/ | grep -v 'index.ts'
   ```
2. **Feature coverage**: Does the same module have an upper-layer API that covers this functionality?
   - Low-level helper functions (e.g., `updateImageAttribute`) covered by higher-level APIs (e.g., `setImageDimensions` / `replaceImages`) → internalize
   - Cross-layer sinking remnants (e.g., `applyReplacementOps`) where original callers weren't updated after sinking → internalize
   - Independent public primitives (e.g., `filterImages`) with real consumers → keep
3. **Pattern determination**: Zero consumers + no independent functional value = dead API

---

## 5. Appendix A

> Application layer interaction design (CLI command structure, VS Code command naming, MCP tool design) to be supplemented in future SPRINTs.
