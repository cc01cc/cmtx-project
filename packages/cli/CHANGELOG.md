# @cmtx/cli 更新日志 / Changelog

## 0.5.3

### Patch Changes

- 5e5026d: Unify credential resolution through `ConfigLoader.resolveStorageAdapter` (PLAN-279)

  - CLI `image copy/move/presign` and `file upload` no longer assemble credentials inline; `copy`/`move` also discover the default config file when `--config` is omitted (same as `upload`/`presign`). `--provider` now only takes effect in the no-config-file fallback.
  - VS Code extension builds credentials via `@cmtx/storage` instead of hand-mapped fields; this fixes Tencent COS credentials always being empty in the extension (wrong key names).
  - MCP `upload` tools fall back to the config file (incl. `.cmtx/.env`) when JSON-RPC args and `process.env` are incomplete.
  - Fix integration-test helper reading `TEST_CMTX_*` values with the wrong keys.
  - `loadConfigFromFile` no longer substitutes twice; `loadFromFile` no longer mutates loader options.

- Updated dependencies [5e5026d]
  - @cmtx/asset@0.6.2
  - @cmtx/storage@0.4.2
  - @cmtx/rule-engine@0.2.8

## [0.5.2] - 2026-09-06

### Patch Changes

- Updated dependencies
  - @cmtx/storage@0.4.1
  - @cmtx/asset@0.6.1
  - @cmtx/rule-engine@0.2.7

## [0.5.1] - 2026-09-06

### Patch Changes

- aa52bed: 配置加载新增 `.env` 自动加载：加载 `cmtx.config.yaml` / `.cmtx/config.yaml` 时自动注入项目根 `.env` 与 `.cmtx/.env`，`process.env` 始终优先，配置中的 `${ENV_VAR}` 无需手动 `export`
  - 移除遗留的 `.cmtxrc.json` 配置入口，`image delete` / `image cleanup` 统一改用 `@cmtx/asset/config` 的 `ConfigLoader`
- Updated dependencies [aa52bed]
- Updated dependencies
  - @cmtx/asset@0.6.0
  - @cmtx/storage@0.4.0
  - @cmtx/rule-engine@0.2.6

## [0.5.0] - 2026-08-22

### Added

- **Bundle CLI**：新增 `cmtx bundle pack|upload`（`pack` 复用 `@cmtx/asset`，`upload` 走 `@cmtx/storage` 中性目标，凭证经 `OSS_ACCESS_KEY_ID/_SECRET`）

---

### Added

- **Bundle CLI**: Added `cmtx bundle pack|upload` (`pack` reuses `@cmtx/asset`, `upload` uses `@cmtx/storage` neutral target with `OSS_ACCESS_KEY_ID/_SECRET`)

## [0.4.2] - 2026-07-27

### Fixed

- **可选 peer 依赖导入崩溃（传递修复）**: 升级 `@cmtx/storage` 至 0.2.1、`@cmtx/asset` 至 0.4.2
  不使用腾讯 COS 时导入本包不再因底层静态 import `cos-nodejs-sdk-v5` 而崩溃

---

### Fixed

- **Optional peer import crash (transitive fix)**: Upgraded `@cmtx/storage` to 0.2.1 and `@cmtx/asset` to 0.4.2
  Importing this package without Tencent COS no longer crashes due to the underlying static import of `cos-nodejs-sdk-v5`

## [0.4.1] - 2026-07-27

### Changed

- 更新依赖版本: `@cmtx/asset` 至 0.4.1，`@cmtx/rule-engine` 至 0.2.3

---

### Changed

- Updated dependencies: `@cmtx/asset` to 0.4.1, `@cmtx/rule-engine` to 0.2.3

## [0.4.0] - 2026-07-26

### Added

- **直接路径上传**: `cmtx image upload --files <paths>` 支持直接上传单张/多张图片文件，无需 Markdown 文件
- **剪切板上传**: `cmtx image upload --from-clipboard` 读取系统剪切板图片并上传
- **运行时存储池选择**: `cmtx image upload --target <name>` 在运行时选择 storages 配置中的存储池
- **自动复制 URL**: 上传成功后，最后一张图片的 URL 自动写入系统剪切板
- **配置解析统一**: `ConfigLoader.resolveStorageAdapter()` 新增方法，将散布在 CLI/extension/MCP server 的配置解析逻辑收归 asset 层
- **vitest 配置修复**: `singleFork: true` 避免 E2E 子进程并行竞争导致 flaky 超时

### Added

- **Direct file upload**: `cmtx image upload --files <paths>` uploads image files directly without a Markdown file
- **Clipboard upload**: `cmtx image upload --from-clipboard` reads an image from the system clipboard and uploads it
- **Runtime storage pool selection**: `cmtx image upload --target <name>` selects a storage pool from the `storages` config at runtime
- **Auto URL copy**: The last image URL is automatically copied to the system clipboard after upload
- **Unified config resolution**: New `ConfigLoader.resolveStorageAdapter()` method centralizes storage adapter creation across CLI, VS Code extension, and MCP server
- **vitest config fix**: `singleFork: true` prevents flaky timeouts from E2E child process contention

## [0.3.0] - 2026-07-01

### Added

- **目录链接扫描**: `cmtx analyze links <dir>` 扫描目录下所有匹配的 Markdown 文件并聚合每文件结果
  - 新增 `--skip-local`：跳过本地文件路径检查
  - 新增 `--skip-http`：跳过 HTTP URL 可达性检查
  - 新增 `--depth <n>`：限制目录递归深度
  - 新增 `--glob <pattern>`：自定义文件匹配模式（默认 `**/*.md`）
- **链接分析增强**: `analyze links` 新增三个选项
  - `--skip-code-blocks`：跳过代码块中的链接与图片引用
  - `--resolve-anchors`：按 github-slugger 规则校验 heading anchor（支持同文档与跨文件）
  - `--project-root`：本地路径按当前文件解析失败时回退到项目根目录

### Changed

- **日志系统替换**: 移除 winston 依赖，改为零依赖手写日志实现；统一 presigned-url 包的 Logger 导入
- **lint:links 集成**: 工作区根目录新增 `lint:links` 脚本并集成到 `pnpm lint`

### Breaking Changes

- `cmtx analyze links` **默认行为变更**: 默认同时检查远程和本地链接。此前默认仅检查远程链接
- `--include-local` **已废弃**: 变为无操作并输出废弃警告，使用 `--skip-local` 恢复此前默认行为

---

### Added

- **Directory Link Scanning**: `cmtx analyze links <dir>` scans all matching Markdown files under a directory, aggregating results per file
  - New `--skip-local`: skip local file path checks
  - New `--skip-http`: skip HTTP URL reachability checks
  - New `--depth <n>`: limit directory recursion depth
  - New `--glob <pattern>`: customize file matching pattern (default `**/*.md`)
- **Link Analysis Enhancements**: `analyze links` gains three new options
  - `--skip-code-blocks`: skip links and image references in code blocks
  - `--resolve-anchors`: validate heading anchors via github-slugger rules
  - `--project-root`: fall back to project root when local path resolution fails

### Changed

- **Logger Replacement**: Removed winston dependency, replaced with zero-dependency hand-written logger; unified Logger imports across presigned-url packages
- **lint:links Integration**: Added `lint:links` script to workspace root and integrated it into `pnpm lint`

### Breaking Changes

- **Default Behavior Change**: `cmtx analyze links` now checks both remote and local links by default. Previously only remote links were checked
- **`--include-local` Deprecated**: Now a no-op with a deprecation warning; use `--skip-local` to restore previous default behavior

## [0.2.0] - 2026-06-16

### Breaking Changes

- **Breaking Change**: CLI 命令分组重构。6 个图片相关命令从顶层移入 `image` 分组：

  - `cmtx copy <file>` → `cmtx image copy <file>`
  - `cmtx move <file>` → `cmtx image move <file>`
  - `cmtx upload <file>` → `cmtx image upload <file>`
  - `cmtx download <file>` → `cmtx image download <file>`
  - `cmtx analyze <dir>` → `cmtx image analyze <dir>`
  - `cmtx presign [input]` → `cmtx image presign [input]`

  顶层命令保持不变：`cmtx config`、`cmtx format`、`cmtx publish`。

  迁移指南：将脚本中的 `cmtx <command>` 替换为 `cmtx image <command>`（6 个图片命令）。

- SPRINT-015: API 统一 - CLI 与各包

  ### Breaking Changes (CLI)

  - **命令选项属性重命名**:
    - `FormatCommandOptions.output` → `outputPath`
    - `SectionNumbersAddOptions.output` → `outputPath`
    - `SectionNumbersRemoveOptions.output` → `outputPath`
  - **Yargs 选项重命名**:
    - `--output` → `--output-path`（format, section-numbers）
    - `--expire` → `--expires`（presign）
    - `--output` → `--output-dir`（download）
    - `--naming` → `--naming-template`（download）
  - **命令选项集中化**: `DownloadCommandOptions`, `DeleteCommandOptions`, `PruneCommandOptions`, `PresignCommandOptions` 已移至 `types/cli.ts` 并统一扩展 `GlobalOptions`

  ### Breaking Changes (@cmtx/rule-engine)

  - **移除废弃选项**: `CreateRuleEngineContextOptions` 中的 `assetAdapter`/`assetPrefix`/`assetNamingTemplate` 已删除，请使用 `upload`/`download`/`transfer` 配置替代

  ### Migration Guide

  **CLI 用户:**

  ```bash
  # Before
  cmtx format --output ./output.md
  cmtx presign --expire 3600

  # After
  cmtx format --output-path ./output.md
  cmtx presign --expires 3600
  ```

  **rule-engine:**

  ```typescript
  // Before
  createRuleEngineContext({ assetAdapter: adapter, assetPrefix: "images/" });

  // After
  createRuleEngineContext({ upload: { adapter, prefix: "images/" } });
  ```

- 拆分 `check-url` 子命令 + stdin 改用 `--stdin` flag

  ### 破坏性变更

  - `analyze links` 的 `--url` / `-u` 选项已移除，请使用 `analyze check-url <url>`
  - `analyze links` 不再支持 `-` 表示 stdin，请使用 `--stdin` flag

### Added

- 新增 `cmtx image prune <searchDir>` 命令，清理目录下所有未被引用的图片
  - 支持 `--dry-run`、`--force`、`--yes`、`--strategy`、`--extensions`、`--max-size`、`--output` 选项
- `cmtx image copy` 和 `cmtx image move` 命令支持独立的 source/target domain 配置
- **cmtx cleanup**: 新增命令，委托 `DeleteService.pruneDirectory` 清理未被引用的图片
- 新增 `cmtx section-numbers add/remove` 命令，支持为 Markdown 标题自动添加/移除层级编号（如 `## 1. 标题`），通过 `@cmtx/rule-engine` 的 `add-section-numbers` / `remove-section-numbers` 规则实现，支持从 `.cmtx/config.yaml` 加载配置，CLI 参数可覆盖
- SPRINT-020: 链接可访问性检测

  - **`@cmtx/cli` 命令重组**：
    - 新增 `cmtx analyze` 命令组
    - `cmtx image analyze` 迁移为 `cmtx analyze images`
    - 新增 `cmtx analyze links <filePath>` 子命令（文件模式 / `--url` 单 URL / `-` stdin）
    - 新增 `--strict` 模式：存在不可访问链接时退出码为 1
    - 新增 `--filter-domain` 域名过滤、`--include-local` 本地路径检测
    - 新增 `formatLinksResult()` 和 `truncateUrl()` 格式化函数

- 拆分 `check-url` 子命令 + stdin 改用 `--stdin` flag

  ### check-url 子命令

  `--url` 选项从 `analyze links` 拆分为独立的 `analyze check-url <url>` 子命令：

  ```bash
  # 之前（需要 - 占位符）
  cmtx analyze links --url https://example.com -

  # 之后
  cmtx analyze check-url https://example.com
  ```

  `check-url` 包含 URL 格式校验（`new URL()`），无效 URL 直接报错。

  ### stdin 改用 `--stdin` flag

  `analyze links` 的 stdin 输入从隐式 `-` position 改为显式 `--stdin` 布尔选项：

  ```bash
  # 之前
  cat article.md | cmtx analyze links -

  # 之后
  cat article.md | cmtx analyze links --stdin
  ```

  `--stdin` 模式包含 TTY 检测：未连接 pipe 时给出友好提示并退出，避免 EISDIR 错误和挂起。

  ### 关联

  - SPRINT-022: Link Check 功能改进
  - CHANGESET-083: 链接提取正则排除反引号

### Changed

- **cmtx delete**: 命令重写，移除自实现，改为薄封装委托 `DeleteService.safeDelete`，支持批量路径
- **cmtx prune**: 移除（由 `cmtx cleanup` 替代）
- AI 配置类型 `AIConfig` / `AIModelConfig` / `AIProvider` 移至 `@cmtx/asset`（`@cmtx/ai` 改为 re-export）
  - rule-engine / cli / vscode：更新 Service 重命名后的 import
  - vscode-extension：移除本地重复的 `env-substitution.ts`（ConfigLoader 内部已处理环境变量替换）
- SPRINT-020: 链接可访问性检测

  - **`@cmtx/asset` 三层 API 重构**：

    - 新增 `checkLinks`（顶层统一 API：提取 + 远程 + 本地）
    - 新增 `checkRemoteLinks`（批量远程 HTTP 链接检测）
    - 新增 `checkLocalLinks`（本地文件存在性检查）
    - 新增 `extractLinks`（从 Markdown/HTML/纯文本提取链接，支持 `filterDomain`/`includeLocal`）
    - 文件重命名：`url-existence-check.ts` → `link-check.ts`
    - 类型重命名：`UrlExistence*` → `Check*` / `*Result` 系列

### Fixed

- **`upload` 命令 `--enable-delete` 配置声明** — 删除功能待 `RuleResult` 扩展后实现，目前仅写回文件
- **`baseDirectory` 传值修复** — 配合 pipeline 的 `basePath` 自动检测，兼容文件路径和目录路径

### Changed

- docs: 拆分用户文档到 docs/ 目录

  将 CLI README 中的命令参考、配置指南、使用教程等内容拆分到独立的文档文件（USR-001 到 USR-005），README 精简为安装说明和文档链接导航。新增 docs/INDEX.md 文档索引。

- **发布工作流规范化与自动化**:
  - 新增 GitHub Actions CI 配置（私有仓库 push 到 internal/develop 时自动触发质量门禁）
  - 新增公开仓库 CI 配置（push 到 main 分支时自动验证）
  - 清理开发文档中的 PR 流程引用，适配实际手动开发流程
  - 新增内部发布流程文档 RELEASE-001（维护者专用）
- cmtx copy 命令内部改用 TransferAssetsService
  - cmtx move 命令独立实现，改用 TransferAssetsService，支持 deleteSource
  - cmtx upload/download 命令内部改用 UploadService / DownloadAssetsService
- `section-numbers add`: 配置加载从 `loadConfigFromFile` 硬编码路径改为 `ConfigLoader`，支持 `--config` / `-c` 选项和 `findDefaultConfig()` 目录遍历
  - `section-numbers remove`: 新增 `--config` / `-c` 选项，支持从配置文件加载 `remove-section-numbers` 规则
- 添加 `tinyglobby` 为直接依赖
  - 更新 `createCoreService` import 路径为 `@cmtx/asset`

## [0.2.0-alpha.2] - 2026-05-17

### Added

- **cmtx cleanup**: 新增命令，委托 `DeleteService.pruneDirectory` 清理未被引用的图片
- **cmtx section-numbers**: 新增 `add/remove` 子命令，支持自动添加/移除 Markdown 标题层级编号

### Changed

- **cmtx delete**: 命令重写，改为委托 `DeleteService.safeDelete`，支持批量路径
- **cmtx prune**: 移除（由 `cmtx cleanup` 替代）
- **配置加载**: `section-numbers` 命令改用 `ConfigLoader`，支持 `--config` / `-c` 选项

---

### Added

- **cmtx cleanup**: New command delegating to `DeleteService.pruneDirectory` to clean unreferenced images
- **cmtx section-numbers**: Added `add/remove` subcommands for automatic section numbering

### Changed

- **cmtx delete**: Rewritten to delegate to `DeleteService.safeDelete`, supports batch paths
- **cmtx prune**: Removed (replaced by `cmtx cleanup`)
- **Config Loading**: `section-numbers` commands now use `ConfigLoader` with `--config` / `-c` support

## [0.2.0-alpha.1] - 2026-05-06

### Added

- **Domain Config**: `cmtx image copy` 和 `cmtx image move` 命令支持独立的 source/target domain 配置

---

### Added

- **Domain Config**: `cmtx image copy` and `cmtx image move` commands support independent source/target domain configuration

## [0.2.0-alpha.0] - 2026-05-05

### Breaking Changes

- **命令分组重构**: 6 个图片相关命令从顶层移入 `image` 分组：

  - `cmtx copy <file>` -> `cmtx image copy <file>`
  - `cmtx move <file>` -> `cmtx image move <file>`
  - `cmtx upload <file>` -> `cmtx image upload <file>`
  - `cmtx download <file>` -> `cmtx image download <file>`
  - `cmtx analyze <dir>` -> `cmtx image analyze <dir>`
  - `cmtx presign [input]` -> `cmtx image presign [input]`

  顶层命令保持不变：`cmtx config`、`cmtx format`、`cmtx publish`。迁移指南：将脚本中的 `cmtx <command>` 替换为 `cmtx image <command>`。

### Added

- **`cmtx image prune`**: 新增 `cmtx image prune <searchDir>` 命令，清理目录下所有未被引用的图片，支持 `--dry-run`、`--force`、`--yes`、`--strategy`、`--extensions`、`--max-size`、`--output` 选项

### Changed

- **cmtx copy/move/upload/download** 命令内部改用新服务层（TransferAssetsService / UploadService / DownloadAssetsService）
- **文档重构**: 拆分用户文档到 `docs/` 目录，README 精简为安装说明和文档链接导航

### Fixed

- **`upload` 命令**: `baseDirectory` 传值修复，配合 pipeline 的 `basePath` 自动检测，兼容文件路径和目录路径
- **`upload` 命令**: `--enable-delete` 配置声明，删除功能待 `RuleResult` 扩展后实现，目前仅写回文件

---

### Breaking Changes

- **Command grouping restructured**: 6 image-related commands moved from top-level to `image` subcommand group

  Migration: `cmtx <command>` -> `cmtx image <command>` for image commands

### Added

- **`cmtx image prune`**: New `cmtx image prune <searchDir>` command to clean up unreferenced images with `--dry-run`, `--force`, `--yes`, `--strategy`, `--extensions`, `--max-size`, `--output` options

### Changed

- **cmtx copy/move/upload/download** commands now use the new service layer (TransferAssetsService / UploadService / DownloadAssetsService)
- **Docs restructuring**: Split user docs to `docs/` directory, README simplified to installation and navigation

### Fixed

- **`upload` command**: Fixed `baseDirectory` to work with pipeline's `basePath` auto-detection for both file and directory paths
- **`upload` command**: `--enable-delete` config declaration; delete functionality pending `RuleResult` extension

## 0.1.0 - 2026-04-11

### 初始发布

#### 功能特性

**图片分析**

- 分析 Markdown 文件中的本地图片
- 报告图片统计信息（数量、大小、类型）
- 识别损坏或缺失的图片引用

**图片上传**

- 批量上传本地图片到云存储
- 支持阿里云 OSS
- 自动替换 Markdown 图片引用
- 预览更改的干运行模式

**配置管理**

- 交互式配置设置
- 支持环境变量
- 基于 YAML 的配置格式

**命令结构**

- `cmtx analyze <file>` - 分析 Markdown 文件中的图片
- `cmtx upload <file>` - 上传 Markdown 文件中的图片
- `cmtx config init` - 初始化配置

#### 技术细节

- 基于 @cmtx/rule-engine、@cmtx/core 和 @cmtx/asset 构建
- 支持 Node.js 18.0.0 或更高版本
- ESM 模块格式
- 完整的 TypeScript 类型定义支持

#### 依赖

- @cmtx/rule-engine: 发布工作流
- @cmtx/core: Markdown 处理核心
- @cmtx/asset: 资产管理
- ali-oss: 阿里云 OSS SDK
- chalk: 终端样式
- ora: 加载指示器
- yargs: 命令行参数解析

---

### Initial Release

#### Features

**Image Analysis**

- Analyze local images in Markdown files
- Report image statistics (count, size, types)
- Identify broken or missing image references

**Image Upload**

- Batch upload local images to cloud storage
- Support for Aliyun OSS
- Automatic Markdown reference replacement
- Dry-run mode for previewing changes

**Configuration Management**

- Interactive configuration setup
- Support for environment variables
- YAML-based configuration format

**Commands**

- `cmtx analyze <file>` - Analyze images in a Markdown file
- `cmtx upload <file>` - Upload images in a Markdown file
- `cmtx config init` - Initialize configuration

#### Technical Details

- Built on top of @cmtx/rule-engine, @cmtx/core, and @cmtx/asset
- Supports Node.js 18.0.0 or higher
- ESM module format
- TypeScript support with full type definitions

#### Dependencies

- @cmtx/rule-engine: Publishing workflow
- @cmtx/core: Core markdown processing
- @cmtx/asset: Asset management
- ali-oss: Aliyun OSS SDK
- chalk: Terminal styling
- ora: Loading indicators
- yargs: Command-line argument parsing
