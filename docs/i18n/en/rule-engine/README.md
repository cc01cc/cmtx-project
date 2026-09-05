---
title: "@cmtx/rule-engine"
category: guide
sidebar_order: 35
lang: en
skip_doc_render: true
---

# @cmtx/rule-engine

[![npm version](https://img.shields.io/npm/v/@cmtx/rule-engine.svg)](https://www.npmjs.com/package/@cmtx/rule-engine)
[![License](https://img.shields.io/npm/l/@cmtx/rule-engine.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Markdown document processing library -- rule engine, content transformation,
metadata management, and cross-platform adaptation.

> Full API documentation: `pnpm run docs` (generated at `docs/typedoc/`)

## 1. Installation

```bash
pnpm add @cmtx/rule-engine
```

## 2. Preset system

Presets are ordered rule collections (string-ID array or `PresetConfig`), run via
`engine.executePreset`. 14 built-in rules are called by string ID
(`strip-frontmatter`, `promote-headings`, `add-section-numbers`, `upload-images`, …).

```typescript
import { createRuleEngineContext } from "@cmtx/rule-engine";

const { engine, registry } = createRuleEngineContext();

const result = await engine.executePreset(
    ["strip-frontmatter", "promote-headings", "add-section-numbers", "upload-images"],
    { document: "## Section\nContent", filePath: "", services: registry },
);
console.log(result.content);
```

## 3. Key features

- **Rule engine** -- composable transformation pipeline with Preset orchestration
- **Content transformation** -- heading promotion, section numbering, text
  replacement, image format conversion
- **Metadata management** -- YAML frontmatter parsing/injection/removal with
  auto-generated ID, date, and updated fields
- **Image processing** -- Markdown img to HTML img conversion, sizing, cloud upload
- **ID generation** -- `IdGenerator` (in `@cmtx/asset`): UUID, slug, MD5 hash,
  NIST FF1 encryption with Luhn checksum (WASM via `loadWASM` from `@cmtx/fpe-wasm`)
- **Node.js batch API** -- `@cmtx/rule-engine/node`:
  `publishAndReplaceFile`, `publishAndReplaceDirectory`
- **Programmatic rule engine** -- `createRuleEngine`, `createDefaultRuleEngine`,
  `createRuleEngineContext`; rules always referenced by string ID
  (`engine.executeRule("fm-validate", context)`)

## 4. Development

```bash
pnpm build      # Build
pnpm test       # Run tests
pnpm lint       # Code quality check
pnpm run docs   # Generate API docs
```

## 5. License

Apache-2.0
