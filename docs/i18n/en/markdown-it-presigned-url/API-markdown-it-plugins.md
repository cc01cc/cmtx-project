---
title: "@cmtx/markdown-it-presigned-url API"
category: api
sidebar_order: 11
sidebar_group: "@cmtx/markdown-it-presigned-url"
lang: en
package: "@cmtx/markdown-it-presigned-url"
status: stable
---

# markdown-it Presigned URL Plugin

> Cloud storage presigned URL support for markdown-it. Includes two packages: `@cmtx/markdown-it-presigned-url` for marking and rendering,
> and `@cmtx/markdown-it-presigned-url-adapter-nodejs` providing Node.js URL signing and cache implementation.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/markdown-it-presigned-url @cmtx/markdown-it-presigned-url-adapter-nodejs
```

## 2. Quick Start

```typescript
import MarkdownIt from 'markdown-it'
import { presignedUrlPlugin } from '@cmtx/markdown-it-presigned-url'
import { UrlSigner, UrlCacheManager } from '@cmtx/markdown-it-presigned-url-adapter-nodejs'

// Create cache and signer
const cache = new UrlCacheManager()
const signer = new UrlSigner({
  storageConfigs: {
    myStorage: {
      provider: 'aliyun-oss',
      region: 'oss-cn-hangzhou',
      bucket: 'my-bucket',
      accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
      accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
    },
  },
  domains: [
    { domain: 'cdn.example.com', useStorage: 'myStorage' },
  ],
  expire: 600,
  maxRetryCount: 3,
}, cache)

// Configure markdown-it
const md = new MarkdownIt()
md.use(presignedUrlPlugin, {
  domains: ['cdn.example.com'],
  imageFormat: 'all',
  getSignedUrl: (src) => cache.get(src),
  requestSignedUrl: async (src) => signer.signUrl(src),
})

// Automatically replace with presigned URLs during rendering
const html = md.render('![](https://cdn.example.com/images/photo.jpg)')
```

## 3. Plugin

### 3.1. presignedUrlPlugin

markdown-it plugin that automatically identifies image URLs matching configured domains and marks them for presigned URL processing.

```ts
function presignedUrlPlugin(md: MarkdownIt, options: PresignedUrlPluginOptions): void
```

| Parameter | Type | Description |
|:------|:------|:------|
| `md` | `MarkdownIt` | markdown-it instance |
| `options` | `PresignedUrlPluginOptions` | Plugin configuration (see below) |

The plugin registers inline parsing rules and renderer rules, overriding `image`, `html_inline`, and `html_block` renderers to handle images matching configured domains.

Plugin configuration options:

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `domains` | `string[]` | — | List of domains to process |
| `imageFormat` | `'markdown' \| 'html' \| 'all'` | — | Image format type |
| `logger` | `Logger` | — | Logger interface (optional) |
| `getSignedUrl` | `(src: string) => string \| null` | — | Synchronously get cached presigned URL |
| `requestSignedUrl` | `(src: string) => Promise<string>` | — | Asynchronously request presigned URL (optional) |
| `onSignedUrlReady` | `() => void` | — | Callback when presigned URL is ready (optional) |
| `enabled` | `boolean \| (() => boolean)` | `true` | Runtime toggle (optional) |

## 4. Node.js Adapter

### 4.1. UrlSigner

URL signer that generates cloud storage presigned URLs based on domain configuration.

```ts
class UrlSigner {
  constructor(options: PresignedUrlAdapterOptions, cacheManager: UrlCacheManager)
  signUrl(url: string): Promise<string>
  getMaxRetryCount(): number
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `signUrl(url)` | `Promise<string>` | Sign a URL, returns the presigned URL |
| `getMaxRetryCount()` | `number` | Get maximum retry count |

`signUrl` execution flow:

1. Check cache: return cached presigned URL if hit
2. Domain matching: find matching domain from configuration
3. Call corresponding signing method based on provider type
4. Write result to cache and return

```typescript
const signedUrl = await signer.signUrl('https://cdn.example.com/images/photo.jpg')
```

### 4.2. UrlCacheManager

Presigned URL cache manager.

```ts
class UrlCacheManager {
  constructor(logger?: Logger)
  get(url: string): string | null
  set(originalUrl: string, signedUrl: string, expireInSeconds: number): void
  has(url: string): boolean
  clear(): void
  canRetry(url: string, maxRetryCount: number): boolean
  getRetryCount(url: string): number
  recordFailure(url: string): number
  resetRetry(url: string): void
  addPendingRequest(url: string, promise: Promise<string>): void
  getPendingRequest(url: string): Promise<string> | undefined
  removePendingRequest(url: string): void
  waitForAllPending(): Promise<void>
}
```

| Method | Description |
|------|------|
| `get(url)` | Get cached presigned URL, automatically checks expiration |
| `set(url, signedUrl, expireInSeconds)` | Set cache |
| `has(url)` | Check if valid cache exists |
| `clear()` | Clear all caches and retry counters |
| `canRetry(url, maxRetryCount)` | Check if retry is available |
| `recordFailure(url)` | Record signing failure count |
| `resetRetry(url)` | Reset failure count |
| `addPendingRequest(url, promise)` | Add pending signing request |
| `waitForAllPending()` | Wait for all pending requests to complete |

> [!TIP]
> Cache uses 90% of TTL as early expiration time to avoid returning expired URLs at the expiration boundary.

### 4.3. PresignedUrlAdapterOptions

```ts
interface PresignedUrlAdapterOptions {
  storageConfigs: Record<string, CloudStorageConfig>
  domains: PresignedUrlDomainConfig[]
  expire: number
  maxRetryCount: number
  logger?: {
    debug: (message: string, ...args: unknown[]) => void
    info: (message: string, ...args: unknown[]) => void
    warn: (message: string, ...args: unknown[]) => void
    error: (message: string, ...args: unknown[]) => void
  }
}
```

| Property | Type | Description |
|:------|:------|:------|
| `storageConfigs` | `Record<string, CloudStorageConfig>` | Storage pool configuration, keyed by storage ID |
| `domains` | `PresignedUrlDomainConfig[]` | Domain configuration array |
| `expire` | `number` | Presigned URL expiration time (seconds) |
| `maxRetryCount` | `number` | Maximum retry count |

### 4.4. CloudStorageConfig

Cloud storage configuration, exported from `@cmtx/storage`.

```ts
interface CloudStorageConfig {
  provider: 'aliyun-oss' | 'tencent-cos' | 'aws-s3'
  region: string
  bucket: string
  accessKeyId?: string
  accessKeySecret?: string
}
```

## 5. References

- Storage adapter details: [@cmtx/storage](../storage/API-storage.md)
- Source code: [GitHub - packages/markdown-it-presigned-url](https://github.com/cc01cc/cmtx-project/tree/main/packages/markdown-it-presigned-url) / [adapter](https://github.com/cc01cc/cmtx-project/tree/main/packages/markdown-it-presigned-url-adapter-nodejs)
