# Package: @cmtx/storage

Object storage adapter library — unified interface for Aliyun OSS and Tencent COS, with credential factory.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing + integration testing
- **ali-oss** — Aliyun OSS SDK
- **cos-nodejs-sdk-v5** — Tencent COS SDK

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- TypeScript typecheck (tests): `tsc --noEmit -p tsconfig.test.json`
- Single unit test: `vitest run tests/adapters/<file>.test.ts`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run
- `pnpm docs` — typedoc

### Integration Tests (require cloud credentials)

- Both OSS+COS: `pnpm test:integration`
- OSS only: `pnpm test:integration:oss`
- COS only: `pnpm test:integration:cos`

## Project Structure

```
src/
  adapters/
    ali-oss.ts      # Aliyun OSS adapter
    tencent-cos.ts  # Tencent COS adapter
    factory.ts      # Adapter factory (auto-detect provider)
    index.ts        # Adapter exports
  credentials.ts    # Credential factory (env-based)
  index.ts          # Public API exports
  types.ts          # Type definitions (StorageAdapter interface)
tests/
  adapters/         # Unit tests
  integration/      # Integration tests (require .env credentials)
```

## Key Conventions

- `StorageAdapter` interface defines all storage operations (upload, download, delete, list, presigned URL)
- Factory pattern (`factory.ts`) creates the correct adapter based on provider string
- Credentials loaded from environment variables via `credentials.ts`
- Integration tests require valid `.env` with OSS/COS credentials in the workspace root
- Integration test config: `vitest.integration.config.ts` — uses 60s timeout for cloud API calls
- All adapters implement the same interface — swap via config
- Presigned URL support built into each adapter

## Notable Internal APIs

以下函数已标记 `@internal`。实施新功能前请搜索：

- `StorageServiceConfig` — 存储服务配置类型（无外部消费者）

## URL Detection API

以下 URL 检测工具从 `@cmtx/asset` 迁入本包：

**公开 API**（从 barrel 导出）：
- `isStorageUrl(url, options?)` — 判断是否为云存储 URL

**内部 API**（不从 barrel 导出，需从 `./url-detector.js` 直接导入）：
- `detectStorageUrl(url, options?)` — 检测云存储 URL 类型和元数据
- `isSignedUrl(url)` — 判断是否为签名 URL
- `isAliyunOssUrl(url)` / `isTencentCosUrl(url)` / `isAwsS3Url(url)` — 提供商特定判断
