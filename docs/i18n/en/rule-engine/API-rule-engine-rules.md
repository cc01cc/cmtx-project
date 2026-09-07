---
title: "@cmtx/rule-engine - Built-in Rules"
category: api
sidebar_order: 32
sidebar_group: "@cmtx/rule-engine"
lang: en
package: "@cmtx/rule-engine"
module: rules
status: stable
---

# @cmtx/rule-engine - Built-in Rules

> Built-in rules module for the rule engine, providing the Rule interface definition and all built-in Rule implementations.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/rule-engine
```

## 2. Using Rules

Built-in rules are invoked by string ID, not by directly importing rule constants:

```typescript
import { createDefaultRuleEngine } from '@cmtx/rule-engine'

const engine = createDefaultRuleEngine()
const result = await engine.executeRule('convert-images', {
  document: markdown,
  filePath: '/path/to/doc.md',
  services: registry,
})
```

Or batch execute via preset:

```typescript
const result = await engine.executePreset(
  ['strip-frontmatter', 'promote-headings'],
  { document: markdown, filePath: '', services: registry },
)
```

## 3. Type Definitions

### 3.1. Rule

Rule interface, all Rules must implement.

```ts
interface Rule {
  id: string
  name: string
  description?: string
  execute(context: RuleContext, config?: unknown): Promise<RuleResult> | RuleResult
}
```

### 3.2. RuleContext

Rule execution context.

```ts
interface RuleContext {
  document: string
  filePath: string
  baseDirectory?: string
  services: ServiceRegistry
  dryRun?: boolean
  input?: Record<string, FrontmatterValue>
}
```

### 3.3. RuleResult

Rule execution result.

```ts
interface RuleResult {
  content: string
  modified: boolean
  messages?: string[]
}
```

## 4. Image Processing Rules

| Rule ID | Description |
|---------|------|
| `convert-images` | Convert Markdown image references to HTML img tags |
| `upload-images` | Upload local images to cloud storage, replace references in Markdown |
| `download-images` | Download remote images to local, replace references in Markdown |
| `transfer-images` | Transfer images between cloud storages |
| `delete-image` | Safely delete local images (with reference checking) |
| `cleanup-images` | Clean up unreferenced orphan images |
| `resize-image` | Adjust HTML img width/height attributes |

## 5. Metadata Rules

| Rule ID | Description |
|---------|------|
| `frontmatter-title` | Convert Markdown level-1 heading to frontmatter title |
| `frontmatter-id` | Generate and write frontmatter id field |
| `frontmatter-date` | Add frontmatter date field |
| `frontmatter-updated` | Update frontmatter updated field |
| `frontmatter-slug` | Generate URL slug from title |
| `strip-frontmatter` | Remove YAML frontmatter from document beginning |
| `frontmatter-map` | Transform frontmatter fields based on mapping table |
| `fm-validate` | Validate frontmatter field completeness and format |

## 6. Section Rules

| Rule ID | Description |
|---------|------|
| `add-section-numbers` | Add numeric numbering to headings (e.g., 1.1, 1.2) |
| `remove-section-numbers` | Remove existing numeric numbering |
| `promote-headings` | Promote heading levels (h2→h1, h3→h2) |

## 7. Other Rules

| Rule ID | Description |
|---------|------|
| `autocorrect` | AutoCorrect text correction (Chinese/English spacing, punctuation) |
| `text-replace` | Regex text replacement |
| `directory-create` | Create output directory |
| `file-copy` | Copy files to target directory |

## 8. References

- Core engine documentation: [rule-engine-core](API-rule-engine-core.md)
- Source code: [GitHub - packages/rule-engine](https://github.com/cc01cc/cmtx-project/tree/main/packages/rule-engine)
