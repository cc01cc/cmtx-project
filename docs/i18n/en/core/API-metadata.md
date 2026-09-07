---
title: "@cmtx/core - Metadata Module"
category: api
sidebar_order: 2
sidebar_group: "@cmtx/core"
lang: en
package: "@cmtx/core"
module: metadata
module_order: 2
status: stable
---

# @cmtx/core - Metadata Module

> Metadata management module for Markdown documents, providing YAML frontmatter splitting, extraction, modification, and generation, as well as section heading extraction and document ordering.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/core
```

## 2. Quick Start

```typescript
import {
  splitFrontmatter,
  extractFrontmatter,
  upsertFrontmatterFields,
  extractSectionHeadings,
  removeFrontmatter,
} from '@cmtx/core'

// Split frontmatter boundaries
const md = `---
title: "Document Title"
category: api
sidebar_order: 2
sidebar_group: "@cmtx/core"
author: "Alice"
date: 2026-01-01
---

# Hello

Body content...`
const result = splitFrontmatter(md)
console.log(result.data)   // 'title: "Document Title"\nauthor: "Alice"\ndate: 2026-01-01'
console.log(result.content) // '# Hello\n\nBody content...'

// Extract frontmatter content
const fm = extractFrontmatter(md)
console.log(fm?.title)  // "Document Title"

// Update frontmatter fields
const updated = upsertFrontmatterFields(md, { tags: ['cmtx', 'docs'] })
console.log(updated.markdown)
```

## 3. Metadata

### 3.1. splitFrontmatter

Split YAML frontmatter boundaries in Markdown text, returning raw YAML data and body.

```ts
function splitFrontmatter(input: string): { hasFrontmatter: boolean; data: string; content: string }
```

| Parameter | Type | Description |
|:------|:------|:------|
| `input` | `string` | Markdown text containing frontmatter |

Returns `hasFrontmatter` (whether frontmatter exists), `data` (raw YAML content), `content` (body after removing frontmatter).

### 3.2. parseYamlFrontmatter

Parse frontmatter YAML content using js-yaml.

```ts
function parseYamlFrontmatter(content: string): Record<string, FrontmatterValue>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `content` | `string` | YAML content string |

```typescript
const { data } = splitFrontmatter(md)
const fields = parseYamlFrontmatter(data)
console.log(fields.title) // "Document Title"
```

`FrontmatterValue`: `string | number | boolean | null | FrontmatterValue[]`

### 3.3. extractFrontmatter

Extract frontmatter content from Markdown text, returning the parsed YAML object.

```ts
function extractFrontmatter(markdown: string): Record<string, FrontmatterValue> | undefined
```

| Parameter | Type | Description |
|:------|:------|:------|
| `markdown` | `string` | Markdown text |

Returns `undefined` when no frontmatter exists, callers can safely use `?.`:

```typescript
const fm = extractFrontmatter(md)
fm?.title  // "Document Title"
fm?.author // "Alice"
```

### 3.4. extractFrontmatterField

Extract a specific frontmatter field value from Markdown text.

```ts
function extractFrontmatterField(
  markdown: string,
  fieldName: string,
): string | undefined
```

| Parameter | Type | Description |
|:------|:------|:------|
| `markdown` | `string` | Markdown text |
| `fieldName` | `string` | Field name to extract |

```typescript
const author = extractFrontmatterField(md, 'author')
// Returns "Alice"
```

### 3.5. upsertFrontmatterFields

Insert or update frontmatter fields, automatically tracking added, updated, and unchanged fields.

```ts
function upsertFrontmatterFields(
  markdown: string,
  fields: Record<string, FrontmatterValue>,
  options?: UpsertFrontmatterOptions,
): FrontmatterUpdateResult
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `markdown` | `string` | — | Markdown text |
| `fields` | `Record<string, FrontmatterValue>` | — | Fields to update or add |
| `options` | `UpsertFrontmatterOptions` | `{}` | Update options (format, createIfMissing) |

`FrontmatterUpdateResult`:

| Property | Type | Description |
|:------|:------|:------|
| `success` | `boolean` | Whether the operation was successful |
| `markdown` | `string` | Processed Markdown text |
| `added` | `string[]` | List of added field names |
| `updated` | `string[]` | List of updated field names |
| `unchanged` | `string[]` | List of unchanged field names |

### 3.6. deleteFrontmatterFields

Delete specified fields from frontmatter. Preserves an empty `---\n---` block when all fields are removed.

```ts
function deleteFrontmatterFields(
  markdown: string,
  fieldKeys: string[],
): string
```

| Parameter | Type | Description |
|:------|:------|:------|
| `markdown` | `string` | Markdown text |
| `fieldKeys` | `string[]` | Array of field names to delete |

```typescript
const md = '---\nauthor: "Alice"\ndraft: true\n---\n\nContent'

// Partial delete: keep frontmatter
const cleaned = deleteFrontmatterFields(md, ['draft'])

// Full delete: keep empty frontmatter block
const empty = deleteFrontmatterFields(md, ['author', 'draft'])
// => "---\n---\n\nContent"

// To remove the entire frontmatter block, use removeFrontmatter
const noFm = removeFrontmatter(md)
// => "Content"
```

### 3.7. extractSectionHeadings

Extract section heading structure from Markdown documents, automatically excluding headings within code blocks.

```ts
function extractSectionHeadings(
  markdown: string,
  options?: SectionHeadingExtractOptions,
): Array<SectionHeading & { lineIndex: number }>
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `markdown` | `string` | — | Markdown text |
| `options` | `SectionHeadingExtractOptions` | `{}` | Extract options (minLevel defaults to 2, maxLevel defaults to 6) |

`SectionHeading`:

| Property | Type | Description |
|:------|:------|:------|
| `level` | `number` | Heading level (1-6) |
| `text` | `string` | Heading text |

### 3.8. convertHeadingToFrontmatter

Convert a specified level of Markdown heading to the `title` field in frontmatter.

```ts
function convertHeadingToFrontmatter(
  markdown: string,
  options?: HeadingConvertOptions,
): string
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `markdown` | `string` | — | Markdown text |
| `options` | `HeadingConvertOptions` | `{}` | Conversion options (headingLevel defaults to 1) |

### 3.9. removeFrontmatter

Remove the entire frontmatter block, keeping only the body content.

```ts
function removeFrontmatter(markdown: string): string
```

## 4. References

- Source code: [GitHub - packages/core/src/metadata.ts](https://github.com/cc01cc/cmtx-project/tree/main/packages/core/src/metadata.ts)
