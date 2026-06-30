---
title: "@cmtx/ai API"
lang: en
package: "@cmtx/ai"
status: stable
---

# @cmtx/ai API

> AI model invocation wrapper, providing unified text generation and Slug generation interfaces based on Vercel AI SDK. Supports DeepSeek, Alibaba Cloud Tongyi Qianwen, and OpenAI-compatible protocols.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/ai
```

## 2. Quick Start

```typescript
import { generateWithModel, generateSlug } from '@cmtx/ai'
import type { AIModelConfig } from '@cmtx/ai'

const model: AIModelConfig = {
  provider: 'deepseek',
  model: 'deepseek-chat',
  apiKey: process.env.DEEPSEEK_API_KEY!,
}

// Text generation
const response = await generateWithModel(model, 'Introduction to TypeScript')
console.log(response)

// Slug generation
const slug = await generateSlug(model, 'TypeScript 入门教程')
// => 'typescript-ru-men-jiao-cheng'
```

## 3. Type Definitions

### 3.1. AIConfig / AIProvider / AIModelConfig

AI configuration related types are defined in `@cmtx/asset` and re-exported here. See [asset-config.md](../asset/API-asset-config.md) for full documentation.

### 3.2. GenerateOptions

Text generation options.

```ts
interface GenerateOptions {
  system?: string
  temperature?: number
  maxTokens?: number
}
```

| Property | Type | Description |
|:------|:------|:------|
| `system` | `string` | System prompt (optional) |
| `temperature` | `number` | Generation temperature, controls randomness (optional) |
| `maxTokens` | `number` | Maximum output token count (optional) |

## 4. Text Generation

### 4.1. generateWithModel

Generate text using the specified model.

```ts
function generateWithModel(
  modelConfig: AIModelConfig,
  prompt: string,
  options?: GenerateOptions,
): Promise<string>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `modelConfig` | `AIModelConfig` | Model configuration |
| `prompt` | `string` | Prompt text |
| `options` | `GenerateOptions` | Generation options (optional) |

#### Return Value

`Promise<string>` — The generated text content.

```typescript
const result = await generateWithModel(
  { provider: 'alibaba', model: 'qwen-plus', apiKey: process.env.DASHSCOPE_API_KEY! },
  'Explain what FPE is in one sentence',
  { temperature: 0.5, maxTokens: 200 },
)
```

::: tip
When `provider` is `'deepseek'`, chain-of-thought output is automatically disabled to ensure only the final text is returned.
:::


## 5. Slug Generation

### 5.1. SlugOptions

Slug generation options.

```ts
interface SlugOptions {
  temperature?: number
  maxTokens?: number
}
```

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `temperature` | `number` | `0.3` | Generation temperature (optional) |
| `maxTokens` | `number` | `300` | Maximum output token count (optional) |

### 5.2. generateSlug

Generate a URL-friendly slug from a title and optional content.

```ts
function generateSlug(
  modelConfig: AIModelConfig,
  title: string,
  content?: string,
  options?: SlugOptions,
): Promise<string>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `modelConfig` | `AIModelConfig` | Model configuration |
| `title` | `string` | Title |
| `content` | `string` | Body content (optional, for context) |
| `options` | `SlugOptions` | Generation options (optional) |

#### Return Value

`Promise<string>` — The generated slug. Contains only lowercase letters, numbers, and hyphens, no more than 30 characters.

```typescript
const slug = await generateSlug(
  { provider: 'deepseek', model: 'deepseek-chat', apiKey: process.env.DEEPSEEK_API_KEY! },
  'TypeScript 入门教程',
  '本文介绍 TypeScript 的基础概念和类型系统',
)
// => 'typescript-ru-men-jiao-cheng'
```

::: tip
Slug uses a dedicated system prompt that instructs the model to output only the slug itself, without reasoning or other text.
:::


## 6. References

- See [TypeDoc generated reference](../README.md) for full type definitions
- Source code: [GitHub - packages/ai](https://github.com/cc01cc/cmtx-project/tree/main/packages/ai)
- Vercel AI SDK: [ai-sdk](https://github.com/vercel/ai)
