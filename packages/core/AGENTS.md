# Package: @cmtx/core

Core Markdown document processing library — image extraction, manipulation, metadata handling, and section numbering.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing
- **js-yaml** — YAML frontmatter parsing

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
  parser.ts           # Image reference parsing (regex-based)
  replace.ts          # Image reference replacement
  filter.ts           # Image filtering (sourceType, hostname, path, regex)
  resize.ts           # Image resize directives
  metadata.ts         # YAML frontmatter handling
   section-numbers.ts  # Section numbering (add/remove)
   counter-value.ts    # Counter value generation (from @cmtx/asset)
   luhn.ts             # LUHN checksum (from @cmtx/rule-engine)
   logger.ts           # Internal logging
   multi-regex.ts      # Multi-pattern regex engine
  utils.ts            # General utilities
  types.ts            # Type definitions
  constants/regex.ts  # Regex patterns
  services/
    service-registry.ts  # DI container for core services
    core-service.ts      # Orchestration service
  index.ts            # Public API exports
```

## Notable Internal APIs

以下函数已标记 `@internal` 不公开导出，但源码公开可读。实施新功能前请确认是否有已有实现：

- `normalizePath()` — 路径规范化（跨平台兼容）
- `sortByOrder()` — 按 frontmatter 字段排序 DocEntry
- `generateFrontmatterYaml()` — 生成 YAML frontmatter 字符串
- `findAllMatches()` / `replaceWithMultipleRegex()` — 多正则匹配/替换
- `isLocalAbsolutePath()` / `isPathInside()` — 本地路径判断
- `CoreError` / `ErrorCode` — 基础错误类型
- `METADATA_REGEX` — frontmatter 正则常量

## 近期变更

- `generateCounterValue` 已从 `@cmtx/asset` 的 `IdGenerator` 提取至此（SPRINT-016），位于 `src/counter-value.ts`
- `LuhnAlgorithm` 已从 `@cmtx/rule-engine` 迁入（SPRINT-010），位于 `src/luhn.ts`
- `ReplacementOp` 类型 + `applyReplacementOps` 函数从 `@cmtx/asset` 下沉至此（纯数据结构 + 纯函数，零 I/O）

- **Regex-centric architecture**: all image parsing uses centralized regex patterns in `constants/regex.ts`
- 4 filter modes: `sourceType`, `hostname`, `absolutePath`, `regex`
- Service layer: `ParserService` / `ReplacerService` registered via `ServiceRegistry`
- `CoreService` orchestrates across services for common workflows
- All functions are synchronous and stateless — no file I/O in this package
- YAML frontmatter parsing uses `js-yaml` with safe schema

## API Export Convention

公开 API 应**只包含领域逻辑**。判断标准：

| 应该公开 | 不应公开 |
|----------|----------|
| CMTX 特有业务逻辑（正则解析、元数据、规则引擎等） | 对 Node 内置或知名 npm 包的薄透传（`crypto.createHash`, `fs.stat`, `js-yaml.load`） |
| CMTX 领域类型/接口（`CmtxConfig`, `Rule`, `StorageAdapter`） | 用户在 CMTX 外有更好的同功能 API（`mime-types`, `file-type`） |
| 用户完成 CMTX 工作流所需的 API | 仅 CMTX 内部使用，无独立领域价值 |
| **框架约定的标准实现/引用实现**（`consoleLogger`, `dummyLogger`） | — |

处理方式：从 `index.ts` barrel 移除 export + 源码标记 `@internal`。详见 `DEV-013 §5.8`。
