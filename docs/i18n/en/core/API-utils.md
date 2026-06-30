---
title: "@cmtx/core - Utilities Module"
lang: en
package: "@cmtx/core"
module: utils
module_order: 3
status: stable
---

# @cmtx/core - Utilities Module

> Provides utility functions, multi-regex operations, section numbering, and logging interfaces.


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
  addSectionNumbers,
  dummyLogger,
  consoleLogger,
} from '@cmtx/core'

// Section numbering
const numbered = addSectionNumbers('# Title\n## Section')

// Logging
dummyLogger.info('Silent log, no output')
consoleLogger.info('Output to console')
```

## 3. Section Numbering

### 3.1. addSectionNumbers

Add numeric numbering to Markdown headings (e.g., `1.`, `1.1.`, `2.1.1.`).

```ts
function addSectionNumbers(
  markdown: string,
  options?: SectionNumbersOptions,
): SectionNumbersResult
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `markdown` | `string` | — | Markdown text |
| `options` | `SectionNumbersOptions` | `{}` | Numbering options (minLevel, maxLevel, startLevel, separator) |

`SectionNumbersResult`: Contains `content` (processed text), `modified` (whether modified), `headingsCount` (number of headings processed).

```typescript
const md = `# Title\n## Section 1\n### Subsection\n## Section 2`
const result = addSectionNumbers(md)
// # 1. Title
// ## 1.1. Section 1
// ### 1.1.1. Subsection
// ## 1.2. Section 2
```

### 3.2. removeSectionNumbers

Remove existing section numbering.

```ts
function removeSectionNumbers(
  markdown: string,
  options?: SectionNumbersOptions,
): SectionNumbersResult
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `markdown` | `string` | — | Markdown text |
| `options` | `SectionNumbersOptions` | `{}` | Numbering options (minLevel, maxLevel, startLevel, separator) |

`SectionNumbersResult`: Contains `content` (processed text), `modified` (whether modified), `headingsCount` (number of headings processed).

```typescript
const md = `# 1. Title\n## 1.1. Section`
const result = removeSectionNumbers(md)
// # Title
// ## Section
```

## 4. Logging

### 4.1. Logger

Logger interface, compatible with the `console` object shape.

```ts
interface Logger {
  debug(message: string, ...args: unknown[]): void
  info(message: string, ...args: unknown[]): void
  warn(message: string, ...args: unknown[]): void
  error(message: string, ...args: unknown[]): void
}
```

| Export | Type | Description |
|:------|:------|:------|
| `consoleLogger` | `Logger` | Console-based logger implementation, outputs to console |
| `dummyLogger` | `Logger` | No-op implementation, all methods are empty functions |

```typescript
import { type Logger, dummyLogger } from '@cmtx/core'

class MyService {
  constructor(private logger: Logger = dummyLogger) {}
  run() {
    this.logger.info('Service started')
  }
}
```

## 5. generateCounterValue

Counter value formatting function, converts a number to a string of specified length and radix (zero-padding, base conversion).

```ts
function generateCounterValue(
  value: number,
  config?: CounterValueConfig,
): string
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `value` | `number` | — | Counter value |
| `config` | `CounterValueConfig` | `{}` | Formatting configuration |

`CounterValueConfig`:

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `length` | `number` | `6` | Output length (zero-padded if too short, truncated if too long) |
| `radix` | `number` | `36` | Base (2-36) |

#### Example

```typescript
import { generateCounterValue } from '@cmtx/core'

generateCounterValue(42, { length: 6, radix: 36 })  // "000042"
generateCounterValue(255, { length: 4, radix: 16 }) // "00FF"
generateCounterValue(5, { length: 3, radix: 10 })   // "005"
generateCounterValue(0, { length: 8, radix: 36 })   // "00000000"
```

## 6. LuhnAlgorithm

Luhn Algorithm utility class, supporting checksum calculation and validation with radix 2-36.

```ts
class LuhnAlgorithm {
  static calculateChecksum(str: string, radix?: number, customAlphabet?: string): string
  static validate(strWithChecksum: string, radix?: number, customAlphabet?: string): boolean
  static appendChecksum(str: string, radix?: number, customAlphabet?: string): string
  static stripChecksum(strWithChecksum: string): string
  static validateAndExtract(
    strWithChecksum: string,
    radix?: number,
    customAlphabet?: string,
  ): { valid: boolean; original?: string }
}
```

#### Example

```typescript
import { LuhnAlgorithm } from '@cmtx/core'

const checksum = LuhnAlgorithm.calculateChecksum('ABC123')
const withCheck = LuhnAlgorithm.appendChecksum('ABC123')
const valid = LuhnAlgorithm.validate(withCheck)  // true
```

## 7. References

- See [TypeDoc generated reference](../README.md) for full type definitions
- Source code: [GitHub - packages/core/src](https://github.com/cc01cc/cmtx-project/tree/main/packages/core/src)
