---
title: "@cmtx/template API"
lang: en
package: "@cmtx/template"
status: stable
---

# @cmtx/template API

> Template rendering toolkit, providing `{variable}` syntax template rendering.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/template
```

## 2. Quick Start

```typescript
import { renderTemplate } from '@cmtx/template'

// Basic rendering
const result = renderTemplate('Hello, {name}!', { name: 'World' })
console.log(result) // 'Hello, World!'
```

## 3. Template Rendering

### 3.1. renderTemplate

Core template rendering function, uses `{variable}` syntax for variable substitution.

```ts
function renderTemplate(
  template: string,
  context: TemplateContext,
  options?: RenderTemplateOptions,
): string
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `template` | `string` | — | Template string, using `{variable}` syntax |
| `context` | `TemplateContext` | — | Context variable object |
| `options` | `RenderTemplateOptions` | — | Optional configuration parameters |

`RenderTemplateOptions`:

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `emptyString` | `'replace' \| 'preserve'` | `'replace'` | Empty string handling: replace with empty or preserve placeholder |
| `trimWhitespace` | `boolean` | `true` | Whether to auto-trim whitespace in variable names |
| `postProcess` | `((result: string) => string)` | — | Post-processing function, for path normalization, etc. |

#### Return Value

`string` — Rendered string with template variables replaced by actual values.

```typescript
// Basic usage
renderTemplate('Hello {name}!', { name: 'World' })
// => 'Hello World!'

// Multiple variables
renderTemplate('{greeting} {name}!', { greeting: 'Hello', name: 'World' })
// => 'Hello World!'

// Undefined variables replaced with empty string
renderTemplate('Hello {name}!', {})
// => 'Hello !'

// Preserve empty string placeholder
renderTemplate('{alt}', { alt: '' }, { emptyString: 'preserve' })
// => '{alt}'

// Post-processing: path normalization
renderTemplate('{dir}/{name}', { dir: 'a', name: 'b' }, {
  postProcess: (s) => s.replace(/\/+/g, '/'),
})
// => 'a/b'
```

## 4. Type Definitions

### 4.1. TemplateContext

Template variable context type.

```ts
interface TemplateContext {
  [key: string]: string | number | boolean | undefined
  date?: string
  timestamp?: string
  uuid?: string
}
```

## 5. References

- See [TypeDoc generated reference](../README.md) for full type definitions
- Source code: [GitHub - packages/template](https://github.com/cc01cc/cmtx-project/tree/main/packages/template)
