---
title: "@cmtx/rule-engine - Core Engine"
category: api
sidebar_order: 31
sidebar_group: "@cmtx/rule-engine"
lang: en
package: "@cmtx/rule-engine"
module: core
status: stable
---

# @cmtx/rule-engine - Core Engine

> Core module of the rule engine, providing Rule registration, execution, and Preset management.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/rule-engine
```

## 2. Quick Start

```typescript
import { createRuleEngineContext, createDefaultRuleEngine } from '@cmtx/rule-engine'

// 1. Create engine + service registry
const { engine, registry } = createRuleEngineContext()

// 2. Use built-in Preset
const context = {
  document: '# Hello\n\n![img](../assets/examples/local.png)',
  filePath: '/path/to/doc.md',
  baseDirectory: '/path/to',
  services: registry,
}

// 3. Execute Preset
const result = await engine.executePreset(
  ['strip-frontmatter', 'upload-images'],
  context,
)
```

## 3. Rule Engine

The rule engine module provides Rule registration, execution, and Preset management.

### 3.1. RuleEngine

Rule engine class, manages and executes all Rules.

```ts
class RuleEngine {
  register(rule: Rule): void
  registerMany(rules: Rule[]): void
  getRule(id: string): Rule | undefined
  getAllRuleIds(): string[]
  setGlobalConfig(config: GlobalRulesConfig): void
  executeRule(
    ruleId: string,
    context: RuleContext,
    ruleConfig?: Record<string, unknown>,
  ): Promise<RuleResult>
  executePreset(
    preset: PresetConfig | SimplePreset,
    context: RuleContext,
    onProgress?: (ruleId: string, result: RuleResult) => void,
  ): Promise<{ content: string; results: Array<{ ruleId: string; result: RuleResult }> }>
  previewPreset(
    preset: PresetConfig | SimplePreset,
    context: RuleContext,
  ): Promise<{ content: string; changes: Array<{ ruleId: string; willModify: boolean }> }>
}
```

| Method | Description |
|------|------|
| `register` | Register a single Rule |
| `registerMany` | Batch register Rules |
| `getRule` | Get a Rule by ID |
| `getAllRuleIds` | Get all registered Rule IDs |
| `setGlobalConfig` | Set global Rules configuration |
| `executeRule` | Execute a single Rule |
| `executePreset` | Execute all Rules in a Preset in sequence |
| `previewPreset` | Preview Preset effect (no actual modification) |

#### Example

```typescript
const engine = createDefaultRuleEngine()

const result = await engine.executePreset(
  ['strip-frontmatter', 'promote-headings'],
  { document: content, filePath: '', services: registry },
)
```

### 3.2. createRuleEngine

Create an empty Rule engine instance.

```ts
function createRuleEngine(): RuleEngine
```

### 3.3. createDefaultRuleEngine

Create a Rule engine instance with default configuration (automatically registers all built-in rules).

```ts
function createDefaultRuleEngine(): RuleEngine
```

### 3.4. createRuleEngineContext

Create a Rule engine context, encapsulating the standard workflow of engine creation, service registration, and context construction.

```ts
function createRuleEngineContext(
  options?: CreateRuleEngineContextOptions,
): RuleEngineContextResult
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `options` | `CreateRuleEngineContextOptions` | `undefined` | Creation options (optional) |

`CreateRuleEngineContextOptions`:

| Property | Type | Description |
|:------|:------|:------|
| `upload` | `UploadServiceConfig` | Upload service configuration |
| `download` | `DownloadServiceConfig` | Download service configuration |
| `transfer` | `TransferServiceConfig` | Transfer service configuration |

#### Return Value

`RuleEngineContextResult`:

| Property | Type | Description |
|:------|:------|:------|
| `engine` | `RuleEngine` | Rule engine instance (with built-in rules registered) |
| `registry` | `ServiceRegistry` | Service registry (internal type, created via `createRuleEngineContext()`) |

## 4. Preset

A preset is a list of Rule IDs to be executed in sequence. Executed via `engine.executePreset()`.

### 4.1. SimplePreset

Simple preset, containing only a list of Rule IDs.

```ts
type SimplePreset = string[]
```

```typescript
const preset: SimplePreset = [
  'strip-frontmatter',
  'promote-headings',
  'frontmatter-title',
]
```

### 4.2. PresetConfig

Full preset configuration.

```ts
interface PresetConfig {
  id: string
  name: string
  description?: string
  steps: RuleStepConfig[]
}
```

## 5. Node.js Batch API (`@cmtx/rule-engine/node` subpath)

```ts
function publishAndReplaceFile(filePath: string, config: PublishReplaceConfig, accessor?: FileAccessor): Promise<PublishReplaceResult>
function publishAndReplaceDirectory(mdFiles: string[], config: PublishReplaceConfig, accessor?: FileAccessor): Promise<{ updatedFiles: string[]; totalUploaded: number; messages: string[] }>
```

| Function | Description |
|:------|:------|
| `publishAndReplaceFile` | Upload images in a single file and replace references |
| `publishAndReplaceDirectory` | Batch-upload images in multiple files and replace references |

## 6. References

- Built-in rules documentation: [rule-engine-rules](API-rule-engine-rules.md)
- Source code: [GitHub - packages/rule-engine](https://github.com/cc01cc/cmtx-project/tree/main/packages/rule-engine)
