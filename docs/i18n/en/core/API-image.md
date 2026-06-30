---
title: "@cmtx/core - Image Module"
lang: en
package: "@cmtx/core"
module: image
module_order: 1
status: stable
---

# @cmtx/core - Image Module

> Image module of the Markdown image processing core library, providing plain text-level image filtering, parsing, replacement, formatting, and dimension adjustment.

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
  filterImages,
  parseImages,
  updateImageRefs,
  formatMarkdownImage,
} from '@cmtx/core'

// 1. Filter local images from Markdown
const markdown = '![alt](../assets/examples/local.png) ![](https://example.com/img.png)'
const localImages = filterImages(markdown, {
  mode: 'sourceType',
  value: 'local',
})

// 2. Parse all images
const allImages = parseImages(markdown)

// 3. Replace image paths and attributes (multi-field mode: match by src, replace multiple fields)
const result = updateImageRefs(markdown, [
  {
    field: 'src',
    pattern: '../assets/examples/local.png',
    newSrc: './uploaded/local.png',
    newAlt: 'uploaded image',
    newTitle: 'click to view full size',
  },
])

// 4. Format image
const mdImage = formatMarkdownImage({ src: '../assets/examples/image.png', alt: 'description' })
```

## 3. Image Filtering

### 3.1. filterImages

Filter images from Markdown text, supporting multiple filter modes.

```ts
function filterImages(
  markdown: string,
  options?: ImageFilterOptions,
): ImageMatch[]
```

`ImageFilterOptions`:

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `mode` | `ImageFilterMode` | — | Filter mode |
| `value` | `ImageFilterValue` | — | Filter value, meaning depends on mode |
| `logger?` | `Logger` | — | Optional logger |

`ImageFilterMode`: `'sourceType' | 'hostname' | 'absolutePath' | 'regex'`

`ImageFilterValue`: `string | RegExp`

- `sourceType` — Filter by image source (`'web'` / `'local'`)
- `hostname` — Filter by web image hostname
- `absolutePath` — Filter by local image path
- `regex` — Match src field by regex

#### Return Value

`ImageMatch[]` — Array of matched images, each result contains parsed image info.

```typescript
interface ImageMatch {
  // Inherited from FileRef
  type: 'local' | 'web'
  src: string
  raw: string
  syntax: 'md' | 'html'
  refType: 'image' | 'link' | 'media' | 'other'
  text?: string
  title?: string
  // ImageMatch-specific fields
  alt: string
  width?: string
  height?: string
}
```

## 4. Image Parsing

### 4.1. parseImages

Parse all image references in Markdown text (supports both Markdown inline syntax and HTML img tags).

```ts
function parseImages(text: string): ParsedImage[]
```

`ParsedImage`:

| Property | Type | Description |
|:------|:------|:------|
| `src` | `string` | Image URL or path |
| `alt?` | `string` | Alternative text |
| `title?` | `string` | Title text |
| `raw` | `string` | Raw matched text |
| `syntax` | `'md' \| 'html'` | Image syntax type |
| `width?` | `string` | Width (HTML images only) |
| `height?` | `string` | Height (HTML images only) |

## 5. Image Replacement

### 5.1. updateImageRefs

Batch replace src, alt, title attributes of images using regex. Supports multi-field mode: identify images by src or raw, replace multiple fields simultaneously.

```ts
function updateImageRefs(text: string, options: ReplaceOptions[]): ReplaceResult
```

`ReplaceOptions`:

| Property | Type | Description |
|:------|:------|:------|
| `field` | `'src' \| 'raw'` | Field used to identify images (match by src or raw) |
| `pattern` | `string \| RegExp` | Match pattern (string or regex) |
| `newSrc?` | `string` | New src value |
| `newAlt?` | `string` | New alt value |
| `newTitle?` | `string` | New title value |

```typescript
// Match by src, replace multiple fields
const result = updateImageRefs(markdown, [
  {
    field: 'src',
    pattern: './old.png',
    newSrc: './new.png',
    newAlt: 'new description',
  },
])
```

### 5.2. applyReplacementOps

Batch replace document content by offset. Pure function, sorts by offset in descending order and replaces from back to front to avoid offset misalignment.

```ts
function applyReplacementOps(documentText: string, options: ReplacementOp[]): string
```

| Parameter | Type | Description |
|:------|:------|:------|
| `documentText` | `string` | Original document text |
| `options` | `ReplacementOp[]` | Replacement operation array |

`ReplacementOp`:

| Property | Type | Description |
|:------|:------|:------|
| `offset` | `number` | Start position of replacement in original text |
| `length` | `number` | Length of text to replace |
| `newText` | `string` | Replacement text |

```typescript
import { applyReplacementOps, type ReplacementOp } from '@cmtx/core'

const result = applyReplacementOps("Hello World!", [
  { offset: 6, length: 5, newText: "TypeScript" }
])
// => "Hello TypeScript!"
```

## 6. Image Formatting

### 6.1. formatMarkdownImage

Generate Markdown image syntax.

```ts
function formatMarkdownImage(options: FormatMarkdownImageOptions): string
```

`FormatMarkdownImageOptions`:

| Property | Type | Description |
|:------|:------|:------|
| `src` | `string` | Image URL |
| `alt?` | `string` | Alternative text |
| `title?` | `string` | Title (displayed on hover) |

### 6.2. formatHtmlImage

Generate HTML img tag.

```ts
function formatHtmlImage(options: FormatHtmlImageOptions): string
```

`FormatHtmlImageOptions`:

| Property | Type | Description |
|:------|:------|:------|
| `src` | `string` | Image URL |
| `alt?` | `string` | Alternative text |
| `attributes?` | `HtmlImageAttributes` | Standard HTML img attributes (width/height/loading/decoding/crossorigin/referrerpolicy) |
| `extraAttributes?` | `Record<string, string>` | Extra attributes (class, id, style, data-*, title, etc.) |

## 7. Image Dimension Adjustment

The image dimension adjustment module provides plain text-level HTML attribute setting and Markdown-to-HTML conversion.

### 7.1. setImageDimensions

Set width / height attributes on HTML img tags. Replaces the attribute if it exists, adds it if not.

```ts
function setImageDimensions(html: string, attrs?: { width?: string; height?: string }): string
```

| Parameter | Type | Description |
|:------|:------|:------|
| `html` | `string` | HTML string containing img tag |
| `attrs` | `{ width?: string; height?: string }` | Dimension attributes to set |

```typescript
// Replace existing width
setImageDimensions('<img src="../assets/examples/test.png" width="300">', { width: '500' })
// => '<img src="../assets/examples/test.png" width="500">'

// Add height
setImageDimensions('<img src="../assets/examples/test.png" width="300">', { width: '500', height: '400' })
// => '<img src="../assets/examples/test.png" width="500" height="400">'
```

### 7.2. toHtmlImage

Convert Markdown image syntax to HTML img tag, supports custom HTML attributes.

```ts
function toHtmlImage(
  markdown: string,
  attributes?: Record<string, string>,
): string
```

| Parameter | Type | Description |
|:------|:------|:------|
| `markdown` | `string` | Markdown image syntax |
| `attributes` | `Record<string, string>` | Optional custom attributes |

```typescript
toHtmlImage('![alt text](image.png)')
// '<img src="image.png" alt="alt text">'

toHtmlImage('![alt](image.png "title")')
// '<img src="image.png" alt="alt" title="title">'

toHtmlImage('![alt](img.png)', { width: '800', loading: 'lazy' })
// '<img src="img.png" alt="alt" width="800" loading="lazy">'
```

## 8. File Reference API

General-purpose file reference parsing, filtering, and replacement. Difference from image API: file references cover all external resource references in Markdown/HTML (images, links, media, etc.), not limited to images.

### 8.1. parseFileRefs

Parse all file references in Markdown/HTML text.

```ts
function parseFileRefs(text: string, options?: { refTypes?: FileRefType[] }): FileRef[]
```

| Parameter | Type | Description |
|:------|:------|:------|
| `text` | `string` | Markdown/HTML text |
| `options?` | `{ refTypes?: FileRefType[] }` | Filter by reference type |

`FileRef`:

| Property | Type | Description |
|:------|:------|:------|
| `type` | `'local' \| 'web'` | Source type |
| `src` | `string` | URL or path |
| `raw` | `string` | Raw matched text |
| `syntax` | `'md' \| 'html'` | Syntax type |
| `refType` | `FileRefType` | Reference type |
| `text?` | `string` | Link text/alt text |
| `title?` | `string` | Title |

`FileRefType`: `'image' | 'link' | 'media' | 'other'`

### 8.2. filterFileRefs

Parse and filter file references by criteria.

```ts
function filterFileRefs(markdown: string, options?: FileRefFilterOptions): FileRef[]
```

`FileRefFilterOptions`:

| Property | Type | Description |
|:------|:------|:------|
| `mode` | `FileRefFilterMode` | Filter mode |
| `value` | `FileRefFilterValue` | Filter value |

`FileRefFilterMode`: `'sourceType' | 'hostname' | 'absolutePath' | 'regex' | 'refType'`

`FileRefFilterValue`: `string | RegExp | FileRefType | FileRefType[]`

### 8.3. replaceFileRefs

Batch replace file references by operation list.

```ts
function replaceFileRefs(text: string, operations: FileRefReplaceOp[]): ReplaceResult
```

`FileRefReplaceOp`:

| Property | Type | Description |
|:------|:------|:------|
| `field` | `'src' \| 'raw'` | Match field |
| `pattern` | `string \| RegExp` | Match pattern |
| `targetRefType` | `FileRefType` | Target reference type |
| `newSrc?` | `string` | New src |
| `newText?` | `string` | New text (alt/text) |
| `newTitle?` | `string` | New title |

### 8.4. isWebSource

Determine whether a URL is a remote web source.

```ts
function isWebSource(src: string): boolean
```

### 8.5. FILE_REF_REGEX

Pre-defined file reference regex constants for matching file references in Markdown/HTML.

```ts
const FILE_REF_REGEX: Record<string, RegExp>
```

## 9. References

- See [TypeDoc generated reference](../README.md) for full type definitions
- Source code: [GitHub - packages/core](https://github.com/cc01cc/cmtx-project/tree/main/packages/core)
