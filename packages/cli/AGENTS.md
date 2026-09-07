# Package: @cmtx/cli

Command-line interface for CMTX — Markdown image management and document processing.

## Tech Stack

- **TypeScript** — standard tsdown build
- **yargs** — command parsing
- **chalk** — terminal colors
- **ora** — loading spinners
- **winston** — logging

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- TypeScript typecheck (tests): `tsc --noEmit -p tsconfig.test.json`
- Single test file: `vitest run tests/<file>.test.ts`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run
- `pnpm dev` — tsdown --watch

## Project Structure

```
src/
  cli.ts            # Entry point — yargs setup
  commands/         # Command handlers (one file per command)
    analyze.ts      # analyze command group entry
    analyze/
      images.ts     # Scan and analyze Markdown images
      links.ts      # Check link accessibility (file/stdin)
      check-url.ts  # Check single URL accessibility
    config.ts       # Configuration management
    file.ts         # file command group entry
    file/
      upload.ts     # Upload arbitrary files
    format.ts       # Markdown <-> HTML conversion
    image/          # Image management commands
      cleanup.ts    # Clean up unused images
      compress.ts   # Compress images (JPEG/PNG/WebP/AVIF)
      copy.ts       # Copy images between storages
      delete.ts     # Delete images
      download.ts   # Download remote images
      move.ts       # Move images between storages
      presign.ts    # Generate presigned URLs
      resize.ts     # Resize images in Markdown (OSS/COS server-side or client-side)
      upload.ts     # Upload images to cloud storage
    publish.ts      # Preset-based document processing
    section-numbers.ts  # Section numbers command group
    section-numbers/
      add.ts        # Add/update section numbers
      remove.ts     # Remove section numbers
  config/           # Config loading directory
  rules/
    rule-adapter.ts # Rule engine adapter for CLI
  types/
    cli.ts          # CLI-specific types
    logger.ts       # Logger types
  utils/            # Utility functions
bin/
  cmtx              # Executable entry
```

## Key Conventions

- Each command is a single file in `commands/` exporting a yargs builder + handler
- Formatter/logger utilities reused across commands
- Rule adapter in `rules/rule-adapter.ts` bridges CLI config to publish Rule engine
- Dev invocation: `node dist/cli.mjs <command>` or `pnpm -F @cmtx/cli exec -- cmtx <command>`
- All commands use `yargs` with `.command()` registration
- Config loading delegates to `@cmtx/asset/config`
- Credential creation delegates to `@cmtx/storage`

## 配置加载规范

所有需要读取配置文件的 CLI 命令必须遵循以下规范：

### 加载优先级

```txt
CLI 参数 (--min-level 3)
    ↓ 覆盖
配置文件 (rules.rule-name.minLevel)
    ↓ 回退
DEFAULT_CONFIG (packages/asset/src/config/types.ts)
```

### 标准模式

1. **使用 `ConfigLoader` 类**：禁止直接调用 `loadConfigFromFile`
2. **注册 `--config` / `-c` 选项**：所有需要配置的命令必须在 yargs builder 中注册
3. **配置发现**：未指定 `--config` 时，调用 `findDefaultConfig()` 向上遍历 10 层目录
4. **错误处理**：
   - `--config` 指定的文件不存在 → 抛出错误
   - 未指定且配置不存在 → graceful fallback 到 `DEFAULT_CONFIG`
5. **参数合并**：CLI 参数覆盖配置文件值，配置文件值覆盖 `DEFAULT_CONFIG`
6. **`.env` 自动加载**：`ConfigLoader.loadFromFile` 在加载配置时自动注入项目根 `.env` 与 `.cmtx/.env`（`process.env` 始终优先），配置中的 `${ENV_VAR}` 无需手动 `export`。除测试外不要直接调用 `loadConfigFromFile` 便捷函数。

### 配置发现路径

未指定 `--config` 时，`findDefaultConfig()` 自当前目录向上 10 层查找 **`cmtx.config.yaml`** 或 **`.cmtx/config.yaml`**。

> **弃用提醒**：旧的 `.cmtxrc.json`（及 `~/.cmtxrc.json`、`/etc/cmtx/.cmtxrc.json`）入口已移除，统一使用上述 YAML 配置。

### 参考实现

`image/upload.ts` 是配置加载的标准参考，新命令应参照此模式实现。

## Docs

- Getting started: [USR-001-getting-started.md](../../docs/i18n/zh-Hans/cli/USR-001-getting-started.md)
- Commands reference: [USR-002-commands-reference.md](../../docs/i18n/zh-Hans/cli/USR-002-commands-reference.md)
- Guides: [USR-003-guides.md](../../docs/i18n/zh-Hans/cli/USR-003-guides.md)
- Troubleshooting: [USR-004-troubleshooting.md](../../docs/i18n/zh-Hans/cli/USR-004-troubleshooting.md)

## 近期变更

- 新增 `analyze` 命令组（SPRINT-020）：`analyze images`（从 `image analyze` 迁移）+ `analyze links`（链接可访问性检测）
- `image analyze` 迁移为 `analyze images`，原 `commands/image/analyze.ts` 移至 `commands/analyze/images.ts`
