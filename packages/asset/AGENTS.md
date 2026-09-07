# Package: @cmtx/asset

Asset management library for CMTX — upload, transfer, download, and delete images in Markdown documents.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing
- **tinyglobby** — file globbing
- **trash** — safe file deletion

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
  compress/         # Image compression (sharp-based, JPEG/PNG/WebP/AVIF)
  config/           # Configuration builder, loader, validation
  delete/           # Image deletion (trash/move/hard-delete strategies)
  download/         # Remote image download
  file/             # File system operations
  services/         # Service layer (asset-service, service-registry)
  shared/           # Shared utilities (MD5, naming templates)
  transfer/         # Remote image copy/move between storages
  upload/           # Image upload to OSS/COS
  utils/
    link-check.ts   # Link accessibility check (checkLinks, checkRemoteLinks, checkLocalLinks, extractLinks)
  index.ts          # Public API
```

## Exports (7 subpaths)

| Path | Contents |
|---|---|
| `.` (main) | All public API — service classes, types |
| `./compress` | CompressImageOptions, compressBuffer, compressFile, compressImages |
| `./download` | DownloadService, types |
| `./upload` | Upload service |
| `./transfer` | Transfer service, URL parser |
| `./shared` | Shared utilities (MD5, naming templates, types) |
| `./config` | Config builder, loader, validator |

## Key Conventions

- Each submodule (`upload/`, `transfer/`, `compress/`, etc.) has its own `index.ts` that defines its public API
- Service classes follow DI pattern: services accept dependencies via constructor
- CoreService + Upload/Download/TransferService/CompressService orchestrate across submodules
- `ServiceRegistry` in `services/` wires all services together
- Upload strategies: OSS and COS via `@cmtx/storage`
- Trash vs move vs hard-delete: configure deletion strategy per use case
- Config loading: `config/builder.ts` for programmatic, `config/loader.ts` for file-based

## Configuration

**@cmtx/asset/config** — CMTX 统一配置的事实源。

| Path | Exports |
|------|---------|
| `./config` | `ConfigLoader`, `loadConfigFromFile`, `CmtxConfig`, `loadEnvForConfig`, `parseEnvFile` |

`ConfigLoader.loadFromFile` 默认自动加载配置文件同目录/项目根的 `.env`（`autoLoadEnv` 可关闭），`process.env` 优先。详见 [CFG-001 §1.5](../../docs/i18n/zh-Hans/CFG-001-configuration-reference.md)。

应用层（CLI, VS Code, MCP）通过 `@cmtx/asset/config` 加载配置，不自行解析 YAML 结构。

配置文档: [CFG-001](../../docs/i18n/zh-Hans/CFG-001-configuration-reference.md)

## Notable Internal APIs

以下函数已标记 `@internal` 不公开导出。实施新功能前请搜索是否有已有实现：

- `transferRemoteImages()` — 跨存储图片转移（底层函数）
- `generateMD5()` — MD5 哈希（Node.js 原生 `crypto.createHash('md5')` 也可替代）
- `scanDirectory()` — 目录扫描（建议用 `FileService.scanDirectory()`）
- `saveConfigToFile()` — 保存配置到文件（建议用 `ConfigLoader` 实例）
- `substituteEnvVars()` / `substituteEnvVarsInObject()` — 环境变量替换（ConfigLoader 内部已处理）

## Public API: Link Check

以下函数已从内部 API 提升为公开导出（SPRINT-020）：

| 函数 | 说明 |
|------|------|
| `checkLinks(text, baseDir, options?)` | 顶层统一 API：从文本提取链接并检测远程/本地可访问性 |
| `checkRemoteLinks(urls, options?)` | 批量检测远程 HTTP 链接可访问性 |
| `checkLocalLinks(paths, baseDir)` | 检查本地文件路径是否存在 |
| `extractLinks(text, options?)` | 从 Markdown/HTML/纯文本中提取链接（支持 `filterDomain`/`includeLocal`） |
| `checkUrlExists(url, options?)` | 检测单个 URL 是否存在 |

返回字段（PLAN-093）：`UrlExistsResult` / `RemoteLinkResult` / `LinkCheckResult` 含可选字段 `responseHeaders`（末次响应头，收到 HTTP 响应时提供）、`redirected`、`finalUrl`；`error` 字段包含完整 cause 链（如 `fetch failed: connect ECONNREFUSED ...`）。405/501 降级 GET 使用独立超时计时。

## 近期变更

- Link Check API 公开导出（SPRINT-020）：`checkLinks`, `checkRemoteLinks`, `checkLocalLinks`, `extractLinks`, `checkUrlExists`，文件重命名 `url-existence-check.ts` → `link-check.ts`
- `IdGenerator` 已从 `@cmtx/rule-engine` 迁入（SPRINT-010），位于 `src/id-generator.ts`
