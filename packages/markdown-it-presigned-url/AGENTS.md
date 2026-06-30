# Package: @cmtx/markdown-it-presigned-url

markdown-it plugin for generating presigned URLs for cloud storage images.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing
- **markdown-it** — Markdown parser plugin architecture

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
  plugin.ts         # Presigned URL markdown-it plugin
  types.ts          # Logger type
  index.ts          # Public API exports
```

## Key Conventions

- Single-purpose plugin: intercepts image rendering to inject presigned URLs
- Plugin configured via `presignedUrlPlugin(md, options)`
- Logger type matches `@cmtx/core` Logger interface for consistency
- Internal classes (`PresignedUrlHandler`, `DomainMatcher`, etc.) are `@internal`

## Notable Internal APIs

以下函数已标记 `@internal`。实施新功能前请搜索是否有已有实现：

- `PresignedUrlHandler` — 插件内部渲染处理器
- `DomainMatcher` — 域名匹配器
- `FormatValidator` — URL 格式校验
- `PresignedUrlPluginOptions` — 插件配置选项类型
