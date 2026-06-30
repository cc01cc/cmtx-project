# Package: @cmtx/markdown-it-presigned-url-adapter-nodejs

Node.js adapter for `@cmtx/markdown-it-presigned-url` — provides URL signing and caching for OSS/COS adapters.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing
- **@cmtx/storage** — OSS/COS adapter integration

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- Single test file: `vitest run tests/<file>.test.ts`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run
- `pnpm typecheck` — tsc --noEmit

## Project Structure

```
src/
  url-signer.ts       # URL signing implementation
  url-cache-manager.ts # Presigned URL cache
  types.ts            # Adapter options types
  index.ts            # Public API exports
```

## Key Conventions

- Wraps `@cmtx/storage` adapters with presigned URL support
- `UrlSigner` signs URLs using adapter's `getSignedUrl`
- `UrlCacheManager` caches signed URLs to reduce API calls
- `PresignedUrlAdapterOptions` configures the adapter integration
- Internal types (`SignerLogger`, `IUrlCacheManager`, etc.) are `@internal`
- `CloudStorageConfig` is not re-exported — consumers import directly from `@cmtx/storage`

## Notable Internal APIs

以下函数已标记 `@internal`。实施新功能前请搜索是否有已有实现：

- `SignerLogger` — 签名器日志接口
- `CacheManagerLogger` — 缓存管理器日志接口
- `IUrlCacheManager` — 缓存管理器接口
- `PresignedUrlCache` / `PresignedUrlCacheItem` — 缓存数据类型
- `PresignedUrlDomainConfig` — 域名配置类型
