---
title: DEV-011 - API Documentation Writing Standards
lang: en
---

# DEV-011: API Documentation Writing Standards

> Defines unified writing standards, Frontmatter schema, package splitting approach, and Markdown syntax conventions for CMTX hand-written API documentation.

## 1. Frontmatter Standards

### 1.1. Basic Fields (inherited from DEV-010)

| Field              | Required | Value                        | Description             |
| ------------------ | -------- | ---------------------------- | ----------------------- |
| `title`            | Yes      | `"@cmtx/core - Image Module"` | Page title              |
| `lang`             | Yes      | `en`                         | BCP 47 language tag     |

### 1.2. API Document-Specific Fields

| Field          | Required | Type   | Example          | Description                              |
| -------------- | -------- | ------ | ---------------- | ---------------------------------------- |
| `package`      | Yes      | string | `"@cmtx/core"`   | Package name                             |
| `module`       | Recommended | string | `"image"`      | Feature module identifier, scope when split into multiple files |
| `category`     | Yes      | string | `api`            | Fixed to `api`                           |
| `sidebar_group`| Yes      | string | `"@cmtx/core"`   | LYJ sidebar group name                   |
| `sidebar_order`| Yes      | number | `10`             | Sort weight                              |
| `module_order` | No       | number | `1`              | Module sort order within same package, only for multi-file |
| `status`       | No       | string | `"stable"`       | `stable | experimental | deprecated`     |
| `since`        | No       | string | `"0.1.0"`        | Version first introduced (recommended, not required) |

### 1.3. Frontmatter Examples

Single-file package:

```yaml
---
title: "@cmtx/template API"
package: "@cmtx/template"
category: api
sidebar_group: "@cmtx/template"
sidebar_order: 10
lang: en
status: stable
since: "0.1.0"
---
```

Multi-file split package:

```yaml
---
title: "@cmtx/core - Image Module"
package: "@cmtx/core"
category: api
sidebar_group: "@cmtx/core"
sidebar_order: 10
lang: en
module: image
module_order: 1
status: stable
---
```

### 1.4. sidebar_order Assignment Table

Files located under `docs/i18n/{lang}/{pkg}/` subdirectories, prefixed with `API-`.

| order | File (relative to `docs/i18n/{lang}/`) | Description                   |
| :---: | -------------------------------------------------------- | ---------------------------- |
|   0   | `{pkg}/README.md`                | Index (`skip_doc_render`)    |
|  1-3  | `core/API-image.md` / `core/API-metadata.md` / `core/API-utils.md` | @cmtx/core |
|   4   | `template/API-template.md`                                                | @cmtx/template |
|  5-6  | `storage/API-storage.md` / `storage/API-storage-adapters.md`            | @cmtx/storage |
|  7-8  | `fpe-wasm/API-fpe-wasm.md` / `autocorrect-wasm/API-autocorrect-wasm.md` | WASM packages |
|  11   | `markdown-it-presigned-url/API-markdown-it-plugins.md`                  | presigned-url series |
| 21-22 | `asset/API-asset-services.md` / `asset/API-asset-config.md`             | @cmtx/asset |
| 31-32 | `rule-engine/API-rule-engine-core.md` / `rule-engine/API-rule-engine-rules.md` | @cmtx/rule-engine |
|  50   | `ai/API-ai.md`                                                          | @cmtx/ai |

## 2. Document Structure Template

Each package's API documentation should follow this skeleton:

```markdown
# @cmtx/{package} API

> One sentence describing the package's purpose.

## Installation

```bash
pnpm add @cmtx/{package}
```

## Quick Start

A complete import + usage example.

## {Module Name}

### {Function/Class/Interface Name}

```ts
Function signature
```

Description paragraph.

#### Parameters

| Parameter | Type | Default | Description |

#### Return Value

Type + description.

#### Example

```typescript
Code example
```

## {Next Module}
...
```

### 2.1. Heading Level Conventions

> General heading hierarchy rules are in `DOC-001 §2`. The following are heading levels specific to API documentation:

| Element        | Heading Level | Description                     |
| -------------- | ------------- | ------------------------------- |
| Page title     | `#`           | `@cmtx/{package} API`           |
| Feature module | `##`          | Corresponds to `@category` group name |
| Specific API   | `###`         | Function/class/interface/type alias name |
| Sub-element    | `####`        | Parameters, return value, example |

## 3. Markdown Syntax Conventions

### 3.1. Function Signatures

Use ` ```ts ` code blocks to wrap TypeScript signatures, placed immediately after the heading:

```
### filterImagesInText

\`\`\`ts
function filterImagesInText(
  text: string,
  options: ImageFilterOptions,
): ImageMatch[]
\`\`\`
```

Rules:

- Remove `export`, `default`, `async` etc. modifiers to keep signatures concise
- Multiple overloads displayed with multiple consecutive signature blocks
- Class signatures show constructor and key methods

### 3.2. Parameter Tables

Use 4-column standard tables:

```
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `text` | `string` | — | Markdown text to process |
| `options` | `ImageFilterOptions` | — | Filter options |
| `mode` | `'sourceType' | 'hostname'` | `'sourceType'` | Filter mode |
```

Rules:

- Column 1: parameter name, wrapped in backticks
- Column 2: TypeScript type, wrapped in backticks
- Column 3: default value, use `—` (em dash) if none
- Column 4: description in English
- Optional parameters: mark with `(optional)` at the end
- When parameters <= 2 and types are simple, use a list instead of a table

### 3.3. Type Parameters (Generics)

```
| Parameter | Constraint | Description |
|-----------|------------|-------------|
| `T` | `extends Record<string, any>` | Data type |
```

### 3.4. Return Values

Single return value uses inline code + paragraph:

```
#### Returns

`Promise<ImageMatch[]>`

Resolved array of image match results.
```

Multi-property return values use 3-column table:

```
| Property | Type | Description |
|----------|------|-------------|
| `text` | `Ref<string>` | Current clipboard content |
| `copy` | `(text?: string) => Promise<void>` | Copy text to clipboard |
| `copied` | `Ref<boolean>` | Whether recently copied successfully |
```

### 3.5. Code Examples

Single example uses ` ```typescript ` blocks (prefer full `typescript` over `ts` for better VitePress syntax highlighting):

```
\`\`\`typescript
import { filterImagesInText } from '@cmtx/core'

const images = filterImagesInText(markdown, { mode: 'sourceType', value: 'local' })
\`\`\`
```

Multi-framework/API style comparison uses `::: code-group`:

```
::: code-group

\`\`\`typescript [CLI Usage]
cmtx image analyze --input README.md
\`\`\`

\`\`\`typescript [API Usage]
import { analyzeImages } from '@cmtx/core'
\`\`\`

:::
```

### 3.6. Inline Code Highlighting

```
\`\`\`typescript{4}
function process(text: string) {
  const result = transform(text)
  if (!result) throw new Error('Failed')
  return result
}
\`\`\`
```

Diff markers (show changes):

```
\`\`\`typescript
const old = 'removed' // [!code --]
const young = 'added'  // [!code ++]
\`\`\`
```

### 3.7. Custom Containers

| Container       | Use Case         | Example Scenario               |
| --------------- | ---------------- | ------------------------------ |
| `::: tip`       | Positive suggestions | Recommended alternative APIs  |
| `::: warning`   | Notes            | Experimental API, signature may change |
| `::: info`      | Supplementary info | Implementation notes, performance tips |
| `::: danger`    | Warning          | Destructive operations, data loss risk |
| `::: details`   | Collapsible content | Long type definitions, multiple examples |
| `> [!NOTE]`     | Short note       | User advisory                  |
| `> [!TIP]`      | Short suggestion | Best practices                 |
| `> [!WARNING]`  | Short warning    | Potential issues               |
| `> [!CAUTION]`  | Short danger     | Negative consequences          |

Complete example:

```
::: tip
Use `filterImagesInText` instead of `parseImages` for better filtering capabilities.
:::

::: warning
This API is still experimental in the current version and its signature may change.
:::

::: details Click to view detailed type definition
\`\`\`typescript
interface ImageFilterOptions {
  mode: 'sourceType' | 'hostname' | 'absolutePath' | 'regex'
  value: string
}
\`\`\`
:::

> [!NOTE]
> All functions are pure synchronous operations and will not trigger async behavior.
```

### 3.8. Cross-package References

Within the same package, use anchors:

```
See [filterImagesInText](#filterimagesintext)
```

Cross-package, use Markdown file links:

```
Image upload functionality is provided by `@cmtx/asset` (see `asset/API-asset-services.md`).
```

Reference TypeDoc types:

```
See the TypeDoc output (`docs/typedoc/`, generated by `pnpm run docs`) for complete type definitions.
```

## 4. Content Writing Standards

### 4.1. Required Content

| Content         | Form                                                        | Description                       |
| --------------- | ----------------------------------------------------------- | --------------------------------- |
| Package description | Blockquote under H1                                      | One sentence about the package's responsibility |
| Installation command | ` ```bash ` code block | `pnpm add @cmtx/{pkg}`                 |                                    |
| Quick start     | ` ```typescript ` code block | A complete, runnable import to use example |
| Core functions  | Signature + parameter table + return value + example        | Main functions per `@category`    |
| Core interfaces/types | ` ```typescript ` definition + property table           | Public interface types            |

### 4.2. Recommended Content

| Content            | Form              | When to Use                   |
| ------------------ | ----------------- | ----------------------------- |
| Utility function summary | 3+ column table  | When 3+ similar utility functions exist |
| Error code table   | 2-column table    | When API explicitly throws errors |
| Edge case explanation | Natural paragraph | When special input needs additional explanation |
| Comparison examples | `::: code-group`  | When different API styles exist |
| Related API index  | Link list         | When intra-package functional relationships are complex |

### 4.3. Content Not to Include

- `@internal` marked symbols
- `@deprecated` marked symbols
- Test helper functions and test utilities
- Temporary, experimental exports
- Fine-grained type definitions already generated and sufficiently clear by TypeDoc

### 4.4. Naming Conventions

| Element                   | Convention                                                                       |
| ------------------------- | -------------------------------------------------------------------------------- |
| Page frontmatter title    | Single file: `@cmtx/{package} API`; multi-file: `@cmtx/{package} - {module}`    |
| H1 title                  | Same as above                                                                    |
| Filename                  | Unified `API-` prefix: single file `API-{package}.md`; multi-file `API-{package}-{module}.md`, e.g. `API-core-image.md` |
| File directory            | Package name as subdirectory, all under `docs/i18n/{lang}/{pkg}/`, e.g. `core/API-image.md` |
| H2 title                  | Chinese feature module name (corresponds to `@category`)                        |
| H3 title                  | Source function/class/interface name (use original camelCase)                    |

### 4.5. Package Splitting

Based on each package's public API count and `@category` group count:

| Package                       | File Count | File List                                                                                     |
| ----------------------------- | :--------: | --------------------------------------------------------------------------------------------- |
| `@cmtx/core`                  |     3      | `core-image.md`(image 26), `core-metadata.md`(metadata 22), `core-utils.md`(utils/log/monitor 17) |
| `@cmtx/asset`                 |     2      | `asset-services.md`(service layer), `asset-config.md`(config) |
| `@cmtx/storage`               |     2      | `storage.md`(core interface), `storage-adapters.md`(adapter implementations) |
| `@cmtx/template`              |     1      | `template.md`                                                                               |
| `@cmtx/rule-engine`           |     2      | `rule-engine-core.md`(engine and publish formatting), `rule-engine-rules.md`(built-in rules) |
| `@cmtx/fpe-wasm`              |     1      | `fpe-wasm.md`                                                                               |
| `@cmtx/autocorrect-wasm`      |     1      | `autocorrect-wasm.md`                                                                       |
| presigned-url series (merged) |     1      | `markdown-it-plugins.md`                                                                    |
| `@cmtx/ai`                    |     1      | `ai.md`                                                                                     |

**Splitting principles**: Single `@category` group export >= 15 → split into separate file; entire package export <= 20 → single file; two functionally coupled packages (plugin + adapter) → merge; WASM wrappers → single file.

## 5. Writing Workflow

### 5.1. Initial Writing

1. Read the package's `index.ts`, organize public exports by `@category` group
2. Refer to section 3.5 to determine file splitting (single file or multi-file)
3. Create `API-{module}.md` (or single file `API-{pkg}.md`) under `docs/i18n/zh-Hans/{pkg}/`, write frontmatter
4. Fill according to section 1 template skeleton: installation → quick start → module grouping
5. For each core function: write signature → parameter table → return value → example
6. Merge similar utility functions into summary table
7. Verify signature accuracy against TypeDoc output
8. Preview rendering in LYJ VitePress development server
9. Complete self-check against section 3 content checklist

### 5.2. Maintenance Workflow

API documentation should be updated dynamically as code changes:

| Trigger Condition | Action | Verification Method |
|-------------------|--------|---------------------|
| New public export | Add signature + parameter table + return value + example in corresponding `api/*.md` | `pnpm docs:sync` validation |
| Public export signature change | Update parameter table and return value description | `pnpm docs:sync` validation |
| Public export removed | Remove corresponding entry from `api/*.md` | `pnpm docs:sync` validation |
| Function marked `@deprecated` | Mark deprecated in API doc and note alternative | `api-review checklist` |
| `@category` reorganization within package | Re-review file splitting plan | — |

**README does not need to sync API details** — README only shows representative APIs and quick start examples. The full API reference is based on each package's hand-written `API-*.md` documents.

## 6. LYJ Compatibility

Hand-written API documents integrate into LYJ `generate-config.ts` sidebar generation through the `category: api` field:

- `generate-config.ts` `CAT_ORDER` needs `api: 5` added
- `LABELS` needs `api: "API Reference"` added
- Navigation `API` link changed from `../typedoc/` to `/cmtx/api/`

Currently LYJ `generate-config.ts` only handles four categories (`guide/config/dev/adr`), not including `api`. The above changes will be executed in LYJ SPRINT-009.

## 7. References

- Example implementation of this spec: `docs/i18n/zh-Hans/core/API-image.md`
- Document directory and frontmatter requirements: `DEV-010-documentation-layout-and-frontmatter.md`
- Package splitting detailed design: `SPRINTS/SPRINT-002-api-docs-writing-standards/design.md`
- LYJ compatibility changes: `LYJ SPRINT-009`
- Type definitions reference: TypeDoc generated `docs/typedoc/`
- Industry references: VueUse (<https://vueuse.org/>), Pinia (<https://pinia.vuejs.org/>), Vitest (<https://vitest.dev/>)
