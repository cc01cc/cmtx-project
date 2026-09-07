---
title: "@cmtx/core"
category: guide
sidebar_order: 99
lang: en
skip_doc_render: true
---

# @cmtx/core

[![npm version](https://img.shields.io/npm/v/@cmtx/core.svg)](https://www.npmjs.com/package/@cmtx/core)
[![License](https://img.shields.io/npm/l/@cmtx/core.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Core markdown document processing library - image parsing/replacement/resize and metadata operations. Operates on plain text only.

> File system operations (batch read/write, deletion) are handled by `@cmtx/asset` (`FileService`, `DeleteService`). This package is plain-text only with no file I/O.
>
> Full API documentation: `pnpm run docs` (generated at `docs/typedoc/`)

## 1. Installation

```bash
pnpm add @cmtx/core
```

## 2. Features

### 2.1. Image Parsing & Formatting

```typescript
import { parseImages, parseFileRefs,
         formatMarkdownImage, formatHtmlImage } from "@cmtx/core";

const images = parseImages(markdown);
const refs   = parseFileRefs(markdown); // all file references (images + attachments)
const mdImg = formatMarkdownImage({ src: "./img.png", alt: "desc", title: "title" });
const htmlImg = formatHtmlImage({ src: "./img.png", alt: "desc", width: "100", height: "100" });
```

### 2.2. Image Filtering

```typescript
import { filterImages } from "@cmtx/core";

const allImages   = filterImages(markdown);
const localImages = filterImages(markdown, { mode: "sourceType", value: "local" });
const webImages   = filterImages(markdown, { mode: "hostname", value: "example.com" });
const pngImages   = filterImages(markdown, { mode: "regex", value: /\.png$/i });
```

### 2.3. Image Replacement

```typescript
import { updateImageRefs } from "@cmtx/core";

const result = updateImageRefs(markdown, [
  { field: "src", pattern: /\.png$/, newSrc: (m) => m.replace(/\.png$/, ".webp"),
    newAlt: "updated", newTitle: "new title" },
]);
```

### 2.4. Image Resize

```typescript
import { setImageDimensions, toHtmlImage } from "@cmtx/core";

const img     = setImageDimensions('<img src="test.png" width="300">', { width: '500' });
const html    = toHtmlImage("![alt](img.png)");
const htmlW   = toHtmlImage("![alt](img.png)", { width: '800' });
```

### 2.5. Metadata

```typescript
import { extractFrontmatter, extractSectionHeadings,
         extractFrontmatterField, splitFrontmatter,
         convertHeadingToFrontmatter, upsertFrontmatterFields,
         removeFrontmatter, deleteFrontmatterFields,
         parseYamlFrontmatter } from "@cmtx/core";

const meta     = extractFrontmatter(markdown); // frontmatter map (undefined if absent)
const headings = extractSectionHeadings(markdown, { minLevel: 2, maxLevel: 4 });
const tag      = extractFrontmatterField(markdown, "tags");
const parsed   = parseYamlFrontmatter("title: Hello"); // parse a YAML string

const wf = convertHeadingToFrontmatter(markdown, { format: "yaml", headingLevel: 1 });
const uf = upsertFrontmatterFields(markdown, { title: "New", tags: ["tech"] }, { createIfMissing: true });
```

### 2.6. Section Numbering

```typescript
import { addSectionNumbers, removeSectionNumbers } from "@cmtx/core";

const numbered = addSectionNumbers(markdown);
const cleaned  = removeSectionNumbers(markdown);
```

### 2.7. File References (FileRef, superset of images)

```typescript
import { parseFileRefs, filterFileRefs, replaceFileRefs } from "@cmtx/core";

const refs     = parseFileRefs(markdown); // all file references
const local    = filterFileRefs(markdown, { mode: "sourceType", value: "local" });
const replaced = replaceFileRefs(markdown, [
  { field: "src", pattern: "./old.png", targetRefType: "image", newSrc: "./new.png" },
]);
```

### 2.8. Utilities

```typescript
import { isWebSource, applyReplacementOps } from "@cmtx/core";

isWebSource("http://cdn.example.com/img.png"); // true
const out = applyReplacementOps(markdown, [
  { field: "src", pattern: /\.png$/, newSrc: "./new.webp" },
]);
```

> Only domain-essential helpers are exported. Internal path/URL/error/multi-regex
> helpers (`normalizePath`, `CoreError`, `findAllMatches`, …) are not public (see `DEV-013 §5.8`).

### 2.9. Logging & Metrics

```typescript
import { dummyLogger, consoleLogger, type Logger } from "@cmtx/core";

// The app injects its own logger (core only defines the Logger interface + defaults)
const logger: Logger = consoleLogger;
logger.info("done");
```

## 3. Package Relationships

```
@cmtx/template  --calls-->  @cmtx/core (plain text processing)
@cmtx/asset     --calls-->  @cmtx/core (plain text processing)
@cmtx/rule-engine   --calls-->  @cmtx/core (plain text processing)
```

- **@cmtx/core** - plain text processing (parse, replace, format, metadata)
- **@cmtx/asset/file** - file system operations (`FileService.filterImagesFromFile`, `replaceImagesInFile`, …)
- **@cmtx/asset/delete** - file-level deletion (DeleteService)

## 4. Development

```bash
pnpm build      # Build
pnpm test       # Run tests
pnpm test parser    # Test specific module
pnpm test filter
pnpm test replace
pnpm test metadata
pnpm test utils
pnpm lint       # Lint & format check
pnpm run docs   # Generate API docs
```
