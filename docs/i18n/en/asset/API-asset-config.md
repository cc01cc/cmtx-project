---
title: "@cmtx/asset - Configuration Module"
category: api
sidebar_order: 22
sidebar_group: "@cmtx/asset"
lang: en
package: "@cmtx/asset"
module: config
status: stable
---

# @cmtx/asset - Configuration Module

> The single source of truth for CMTX unified configuration, providing config file loading, saving, validation, environment variable substitution, and template generation.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/asset
```

## 2. Quick Start

```typescript
import {
  loadConfigFromFile,
  validateConfig,
  generateDefaultConfig,
} from '@cmtx/asset'

// 1. Generate default config template
const template = generateDefaultConfig()

// 2. Load config from file
const config = await loadConfigFromFile('./cmtx.config.yaml')

// 3. Validate config
const result = validateConfig(config)
if (!result.isValid) {
  console.error(result.errors.join('\n'))
}
```

## 3. Config Loading

### 3.1. ConfigLoader

Configuration loader class, supports loading from YAML files or strings with automatic environment variable substitution.

```ts
class ConfigLoader {
  constructor(options?: { verbose?: boolean; envResolver?: (name: string) => string | undefined })
  loadFromFile(configPath: string): Promise<CmtxConfig>
  loadFromString(content: string): CmtxConfig
  saveToFile(configPath: string, config: CmtxConfig): Promise<void>
  findDefaultConfig(): Promise<string | undefined>
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `loadFromFile(configPath)` | `Promise<CmtxConfig>` | Load config from YAML file |
| `loadFromString(content)` | `CmtxConfig` | Load config from YAML string |
| `saveToFile(configPath, config)` | `Promise<void>` | Save config to YAML file |
| `findDefaultConfig()` | `Promise<string \| undefined>` | Find default config file path (traverses up directories for `cmtx.config.yaml` or `.cmtx/config.yaml`) |


### 3.2. loadConfigFromFile

Convenience function to load config from a file.

```ts
function loadConfigFromFile(configPath: string, options?: { verbose?: boolean; envResolver?: (name: string) => string | undefined }): Promise<CmtxConfig>
```

### 3.3. loadConfigFromString

Convenience function to load config from a YAML string.

```ts
function loadConfigFromString(content: string, options?: { verbose?: boolean; envResolver?: (name: string) => string | undefined }): CmtxConfig
```

## 4. Config Validation

### 4.1. validateConfig

Validate configuration, returning a validation result object.

```ts
function validateConfig(config: CmtxConfig): ValidationResult
```

#### ValidationResult (class)

| Method | Return Value | Description |
|:------|:--------|:------|
| `hasErrors()` | `boolean` | Whether errors exist |
| `hasFatal()` | `boolean` | Whether fatal errors exist |
| `format()` | `string` | Format and output all error messages |

#### ConfigValidationError

| Property | Type | Description |
|:------|:------|:------|
| `path` | `string` | Error path (e.g., `storages.default.adapter`) |
| `message` | `string` | Error message |
| `severity` | `'error' \| 'warning'` | Severity level |

#### Example

```typescript
import { validateConfig } from '@cmtx/asset'

const result = validateConfig(config)
if (result.hasErrors()) {
  console.error(result.format())
}
```

## 5. Config Types

### 5.1. CmtxConfig

CMTX unified configuration interface, corresponding to the `cmtx.config.yaml` file structure.

```ts
interface CmtxConfig {
  version: string
  storages?: Record<string, CmtxStorageConfig>
  presignedUrls?: CmtxPresignedUrlConfig
  ai?: AIConfig
  rules?: Record<string, RuleConfig>
  presets?: Record<string, PresetConfig>
}
```

| Property | Type | Description |
|:------|:------|:------|
| `version` | `string` | Config version |
| `storages?` | `Record<string, CmtxStorageConfig>` | Storage pool configuration |
| `presignedUrls?` | `CmtxPresignedUrlConfig` | Presigned URL configuration |
| \`ai?\` | \`AIConfig\` | AI configuration (see [AIConfig](#) type) |
| `rules?` | `Record<string, RuleConfig>` | Global rules configuration |
| `presets?` | `Record<string, PresetConfig>` | Presets (rule collections) |

### 5.2. CmtxStorageConfig

Configuration for a single storage in the storage pool.

```ts
interface CmtxStorageConfig {
  provider?: string
  adapter: string
  config: Record<string, string>
}
```

| Property | Type | Description |
|:------|:------|:------|
| `provider?` | `string` | Compatibility hint; ignored for YAML selection, so omit it in config files |
| `adapter` | `string` | Actual adapter type: `aliyun-oss` or `tencent-cos` |
| `config` | `Record<string, string>` | Adapter configuration (use environment variables for sensitive fields) |

`storages` is a pool keyed by storage ID. `default` is only a conventional ID, not a special Provider; rules select one ID through `useStorage`. Configure multiple providers as multiple storage IDs, not as a Provider array inside one `default` entry.

### 5.3. PresetConfig

Preset configuration, can be a simple (string[]) or full (PresetConfigFull) version.

```ts
type PresetConfig = string[] | PresetConfigFull
```

#### Example

```typescript
import type { CmtxConfig, CmtxStorageConfig } from '@cmtx/asset'

// Complete config object structure
const config: CmtxConfig = {
  version: 'v2',
  storages: {
    default: {
      adapter: 'aliyun-oss',
      config: {
        region: 'oss-cn-hangzhou',
        bucket: '${CMTX_BUCKET}',
        accessKeyId: '${CMTX_ACCESS_KEY_ID}',
      },
    },
  },
  presignedUrls: {
    expire: 600,
    domains: [
      { domain: 'cdn.example.com', useStorage: 'default' },
    ],
  },
}
```

## 6. Presigned URL

### 6.1. resolvePresignedUrlOptions

Resolve presigned URL configuration, mapping storage pool configuration to the runtime-required format.

```ts
function resolvePresignedUrlOptions(
  presignedUrls: CmtxPresignedUrlConfig,
  storages?: Record<string, CmtxStorageConfig>,
): PresignedUrlResolvedOptions
```

| Parameter | Type | Description |
|:------|:------|:------|
| `presignedUrls` | `CmtxPresignedUrlConfig` | Presigned URL configuration |
| `storages?` | `Record<string, CmtxStorageConfig>` | Storage pool configuration |

#### PresignedUrlResolvedOptions

| Property | Type | Description |
|:------|:------|:------|
| `storageConfigs` | `Record<string, CloudStorageConfig>` | Resolved storage configurations |
| `domains` | `ResolvedDomainConfig[]` | Domain configuration list |
| `expire` | `number` | Expiration time (seconds) |
| `maxRetryCount` | `number` | Maximum retry count |
| `imageFormat?` | `'markdown' \| 'html' \| 'all'` | Image format |

## 7. generateDefaultConfig

Generate the default configuration template string.

```ts
function generateDefaultConfig(): string
```

#### Example

```typescript
import { generateDefaultConfig } from '@cmtx/asset'

// Get YAML template
const template = generateDefaultConfig()
```

## 8. Dotenv Files

```ts
function parseEnvFile(content: string): Record<string, string>
function loadEnvForConfig(configPath: string): EnvResolver
```

| Function | Description |
|:------|:------|
| `parseEnvFile` | Parse `.env` file content into a key-value map |
| `loadEnvForConfig` | Load `.env` by config file location (called internally by `ConfigLoader`) |

## 9. References

- Configuration reference: [CFG-001](../CFG-001-configuration-reference.md)
- Source code: [GitHub - packages/asset](https://github.com/cc01cc/cmtx-project/tree/main/packages/asset)
