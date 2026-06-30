# Package: @cmtx/rule-engine

Markdown document processing — rule engine, content transformation, metadata management, and cross-platform adaptation.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing
- **unified / remark / rehype** — Markdown/HTML AST processing
- **@cmtx/fpe-wasm** — optional dependency for metadata ID generation

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- TypeScript typecheck (tests): `tsc --noEmit -p tsconfig.test.json`
- Single test file: `vitest run tests/<file>.test.ts`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run
- `pnpm docs` — typedoc

## Project Structure

```
src/
  rules/
    engine.ts           # Rule engine — orchestrates rule execution
    rule-types.ts       # TextRule / FileRule type definitions
    service-registry.ts # FileSystemService, CallbackService injection
    services/           # Injected services (asset wrapper, callback)
    utils/              # Rule utilities
    built-in/           # 14 built-in rules:
                        #   text-rules, metadata-rules, image-rules (8 rules: convert/upload/download/delete/cleanup/resize/transfer/compress),
                        #   section-rules, frontmatter-map-rule,
                        #   fm-validate-rule, autocorrect-rule,
                        #   file-copy-rule, directory-create-rule,
                        #   promote-headings-rule
  preset/
    registry.ts         # Preset registry — preset = config + rule selection
    wechat/             # WeChat public account preset
  metadata/
    id-generator.ts     # Metadata ID generation (FPE-based)
    fpe-ff1.ts          # FF1 encryption adapter
    luhn.ts             # LUHN checksum
    markdown-file-query.ts
    markdown-metadata-extractor.ts
    metadata-registry.ts
    id-validator.ts
  markdown/
    render-html.ts      # Markdown-to-HTML rendering (unified pipeline)
  node/
    batch-process.ts    # Batch file processing (recursive directory)
    index.ts            # Node.js specific exports
  rule-context.ts       # Rule context factory
  index.ts              # Main entry (universal exports)
  types.ts              # Shared types
```

## Exports (2 subpaths)

| Path | Contents |
|---|---|
| `.` (main) | All public API — Rule engine, presets, metadata utilities, markdown processing |
| `./node` | Node.js-specific batch processing (file system operations) |

## Key Conventions

- **Two rule types**: `TextRule` (pure text transform, stateless) and `FileRule` (has file system access, stateful)
- Rules are stateless by default — file operations are injected via `FileSystemService`
- Built-in rules in `rules/built-in/` — each rule is a self-contained module
- Presets combine rule selection + config (see `preset/wechat/` for example)
- Metadata ID generation relies on optional `@cmtx/fpe-wasm` — handle missing gracefully
- `./node` exports are separated for non-Node.js environments (edge, browser)

## Notable Internal APIs

以下模块已标记 `@internal` 不公开导出，但源码可读。实施新功能前搜索是否已有实现：

- `IdGenerator` — `src/metadata/id-generator.ts`（多策略 ID 生成，slug/uuid/hash/FF1）
- `MarkdownFileQuery` — `src/metadata/markdown-file-query.ts`（文档文件系统查询）
- `MetadataRegistry` — `src/metadata/metadata-registry.ts`（元数据 JSON 持久化）
- `isUniqueId` — `src/metadata/id-validator.ts`（文件系统级 ID 唯一性校验）
- `MarkdownMetadataExtractor` — `src/metadata/markdown-metadata-extractor.ts`（文件元数据提取）
- `AssetRef` — `src/rules/service-registry.ts`（本地 asset 引用类型）
- `ServiceRegistryImpl` — `src/rules/services/service-registry-impl.ts`（服务注册表实现）
- `CoreContext` — `src/rules/service-registry.ts`（核心上下文，RuleContext 的子集）
- `FileSystemServiceImpl` — `src/rules/services/file-system-service.ts`（文件系统服务实现）
- 全部 14 个内置 Rule 常量 — 通过 string ID 调用

## 已移除的服务

以下服务已在 SPRINT-010/016 中移除，不再导出：

- `CallbackService` / `CallbackServiceConfig` — 回调场景已被配置驱动策略替代
- `PresignedUrlService` / `PresignedUrlServiceConfig` — 仅有接口无实现
- `StorageService` / `StorageServiceConfig` — 与 `@cmtx/storage` 重复设计
- `CounterService` / `CounterServiceConfig` / `CounterServiceImpl` / `createCounterService` — 纯 `+1` 内联在 Rule 中，`generateCounterValue()` 已下沉至 `@cmtx/core`
