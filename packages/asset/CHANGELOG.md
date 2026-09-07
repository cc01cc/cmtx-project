# @cmtx/asset 更新日志 / Changelog

## 0.6.2

### Patch Changes

- 5e5026d: Unify credential resolution through `ConfigLoader.resolveStorageAdapter` (PLAN-279)

  - CLI `image copy/move/presign` and `file upload` no longer assemble credentials inline; `copy`/`move` also discover the default config file when `--config` is omitted (same as `upload`/`presign`). `--provider` now only takes effect in the no-config-file fallback.
  - VS Code extension builds credentials via `@cmtx/storage` instead of hand-mapped fields; this fixes Tencent COS credentials always being empty in the extension (wrong key names).
  - MCP `upload` tools fall back to the config file (incl. `.cmtx/.env`) when JSON-RPC args and `process.env` are incomplete.
  - Fix integration-test helper reading `TEST_CMTX_*` values with the wrong keys.
  - `loadConfigFromFile` no longer substitutes twice; `loadFromFile` no longer mutates loader options.

- Updated dependencies [5e5026d]
  - @cmtx/storage@0.4.2

## [0.6.1] - 2026-09-06

### Patch Changes

- 修复 Windows 路径处理：getObjectMeta 兼容 SDK v3 小写 headers；analyzeDirectory 引用去重与 glob 输出路径归一化，修复 orphan 误判；isUniqueId 的 glob pattern 分隔符归一化。
- Updated dependencies
  - @cmtx/storage@0.4.1

## [0.6.0] - 2026-09-06

### Minor Changes

- aa52bed: 配置加载新增 `.env` 自动加载：加载 `cmtx.config.yaml` / `.cmtx/config.yaml` 时自动注入项目根 `.env` 与 `.cmtx/.env`，`process.env` 始终优先，配置中的 `${ENV_VAR}` 无需手动 `export`
  - 移除遗留的 `.cmtxrc.json` 配置入口，`image delete` / `image cleanup` 统一改用 `@cmtx/asset/config` 的 `ConfigLoader`

### Patch Changes

- 安全升级 `cos-nodejs-sdk-v5` 至 3.0.0，移除旧 `request` / `fast-xml-parser` COS 依赖链；保留 `StorageAdapter` API，并覆盖 SDK v3 签名行为回归。
  - 升级 optional `sharp` 至 0.35.x，修复旧 libvips 依赖审计风险。
- Updated dependencies
  - @cmtx/storage@0.4.0

## [0.5.0] - 2026-08-22

### Added

- **Bundle Manifest 增强**：`pack` 补 `main_sha256`/`main_size` 与 `role`，`manifest` 序列化/解析支持新字段
- **解包安全加固**：`unpack` 增加路径穿越防护（`..`/绝对路径/越界）与 SHA-256 校验、zip bomb 限额（`maxTotalSize` 50MiB / `maxAssetCount` 200）
- **新增校验 API**：新增 `validateBundle`/`inspectBundle`（完整校验/仅预览），单一校验真相源（`validate.ts`）

---

### Added

- **Bundle Manifest Enhancement**: `pack` now includes `main_sha256`/`main_size` and `role`, with manifest serialization/parsing support
- **Unpack Hardening**: `unpack` adds path traversal protection (`..`/absolute/escaping) with SHA-256 verification and zip bomb limits (`maxTotalSize` 50MiB / `maxAssetCount` 200)
- **New Validation APIs**: Added `validateBundle`/`inspectBundle` (full validation/preview only), single source of truth (`validate.ts`)

## [0.4.2] - 2026-07-27

### Fixed

- **可选 peer 依赖导入崩溃（传递修复）**: 升级 `@cmtx/storage` 至 0.2.1
  此前不使用腾讯 COS 的消费方导入 `@cmtx/asset` 主入口（如 `checkUrlExists`）会因底层 `@cmtx/storage` 顶层静态 import `cos-nodejs-sdk-v5` 而崩溃，现已修复

---

### Fixed

- **Optional peer import crash (transitive fix)**: Upgraded `@cmtx/storage` to 0.2.1
  Consumers not using Tencent COS no longer crash when importing the `@cmtx/asset` main entry (e.g. `checkUrlExists`) due to the underlying `@cmtx/storage` top-level static import of `cos-nodejs-sdk-v5`

## [0.4.1] - 2026-07-27

### Added

- **响应头暴露**: `UrlExistsResult` / `RemoteLinkResult` / `LinkCheckResult` 新增可选字段 `responseHeaders`、`redirected`、`finalUrl`，消费方可识别 CDN 限流、重定向循环等边缘场景

### Fixed

- **错误根因透传**: `checkUrlExists` / `checkRemoteLinks` / `checkLinks` 网络错误时返回完整 cause 链（如 `fetch failed: connect ECONNREFUSED 1.2.3.4:443`），不再仅有 `fetch failed`
- **405/501 降级超时隔离**: GET 降级使用独立 AbortController，HEAD 耗时不再计入 GET 降级超时

---

### Added

- **Response Headers Exposure**: New optional fields `responseHeaders`, `redirected`, `finalUrl` on `UrlExistsResult` / `RemoteLinkResult` / `LinkCheckResult` enable consumers to identify CDN rate limiting, redirect loops, etc.

### Fixed

- **Error Cause Propagation**: `checkUrlExists` / `checkRemoteLinks` / `checkLinks` now return the full cause chain on network errors (e.g., `fetch failed: connect ECONNREFUSED 1.2.3.4:443`) instead of just `fetch failed`
- **Independent GET Fallback Timeout**: The 405/501 fallback GET uses its own `AbortController`; HEAD response time no longer reduces the GET timeout budget

## [0.4.0] - 2026-07-26

### Added

- **配置解析统一**: 新增 `ConfigLoader.resolveStorageAdapter()` 方法，统一配置解析入口，替代各消费者（CLI/VS Code Extension/MCP Server）的内联实现
- **新公开类型**: 新增 `ResolvedStorage` 和 `BatchConflictStrategy` 类型

### Changed

- **js-yaml 升级**: 升级至 5.2.2，适配 API 变更（`quotingType` → `quoteStyle`，`import yaml` → `import * as yaml`）
- **移除 `@types/js-yaml`**: js-yaml 5 已内置类型声明，不再需要独立类型包

---

### Added

- **Unified Config Resolution**: Added `ConfigLoader.resolveStorageAdapter()` method, replacing inline implementations across CLI, VS Code Extension, and MCP Server
- **New Public Types**: Exported `ResolvedStorage` and `BatchConflictStrategy` types

### Changed

- **js-yaml Upgrade**: Upgraded to 5.2.2, adapted API changes (`quotingType` → `quoteStyle`, `import yaml` → `import * as yaml`)
- **Removed `@types/js-yaml`**: js-yaml 5 ships its own type declarations

## [0.3.0] - 2026-07-01

### Added

- **链接检测选项增强**: `checkLinks()` 新增 `skipLocal` 和 `skipHttp` 选项，支持跳过本地文件或 HTTP 链接检查
- **跨文件锚点解析**: `checkLocalLinks` 支持 `file.md#anchor` 格式的跨文件 heading anchor 解析，配合 `--project-root` 回退路径

### Deprecated

- **`includeLocal` 选项**: `checkLinks()` 的 `includeLocal` 参数已废弃，使用 `skipLocal`（反转逻辑）替代

---

### Added

- **Link Check Options**: `checkLinks()` now supports `skipLocal` and `skipHttp` options to skip local file or HTTP link checks
- **Cross-file Anchor Resolution**: `checkLocalLinks` supports `file.md#anchor` format cross-file heading anchor resolution, works with `--project-root` fallback

### Deprecated

- **`includeLocal` option**: `checkLinks()` `includeLocal` parameter is deprecated, use `skipLocal` (inverted logic) instead

## [0.2.0] - 2026-06-16

### Added

- **URL 存在性检测**: 新增 `checkUrlExists()` 函数，通过 HTTP HEAD 请求检测 URL 可达性，支持超时控制、自定义请求头和重定向策略。HEAD 请求返回 405/501 时自动降级为 GET + `Range: bytes=0-0`
- **批量 URL 检测**: 新增 `checkUrlExistsBatch()` 函数，支持批量 URL 检测，内置并发控制（`p-limit`）
- **文本 URL 提取**: 新增 `extractUrlsFromText()` 函数，从 Markdown/HTML/纯文本中提取 URL，支持自定义正则和去重
- **文本 URL 检测**: 新增 `checkUrlsInText()` 函数，从文本中提取 URL 并批量检测可达性
- **链接检测 API**: 新增 `checkLinks()`（顶层统一 API：提取 + 远程 + 本地）、`checkRemoteLinks()`（批量远程 HTTP 链接检测）、`checkLocalLinks()`（本地文件存在性检查）、`extractLinks()`（从 Markdown/HTML/纯文本提取链接，支持 `filterDomain`/`includeLocal`）。文件重命名：`url-existence-check.ts` → `link-check.ts`
- **JSON Schema**: 从 TypeScript 类型自动生成 `cmtx.schema.json`，构建时产出 `dist/config/cmtx.schema.json`
- **配置模板**: 默认配置模板首行添加 `# yaml-language-server: $schema=./.cmtx/config.schema.json` modeline
- **类型定义迁移**: 从 `@cmtx/core` 迁入 `DeletionStrategy`、`DeleteFileOptions`、`DeleteFileResult`、`FileReplaceResult`、`DirectoryReplaceResult` 类型定义
- **Service 层**: 新增 `CoreService` 和 `createCoreService`（从 `@cmtx/core` 上移），新增 `Service<TConfig>` 接口导出
- **公共导出**: 新增 `AssetService`、`AssetServiceConfig`、`CoreServiceConfig` 公共导出
- **目录清理**: 新增 `DeleteService.pruneDirectory()` 方法及 `PruneOptions`、`PruneEntry`、`PruneResult` 类型
- **目录扫描**: 新增 `scanDirectory()` 函数，批量扫描目录下的 Markdown 文件，提取 frontmatter 和元数据
- **ID 生成器**: 新增 `IdGenerator` 类（多策略 ID 生成：slug/uuid/hash/FF1），新增 `EncryptedIdOptions`、`EncryptedIdValidationResult`、`FF1EncryptOptions` 类型
- **ValidationResult**: 新增 `ValidationResult` 类，`validateConfig()` 返回 `ValidationResult`（含 `.format()`, `.hasErrors()`, `.hasFatal()`）
- **download-images 配置**: `DEFAULT_CONFIG` 和模板新增 `download-images` 默认配置，含 `useStorage: "default"`
- **服务拆分**: 新增 UploadService（单存储上传）、DownloadAssetsService（多存储下载）、TransferAssetsService（跨存储转移），AssetService 保留为 deprecated 兼容层
- **选项参数**: UploadService、DownloadService、TransferService 各新增 `options` 参数
- **导出 `ReplaceConfig`** 公共类型
- **URL 类型定义**: 新增 `UrlExistenceCheckOptions`、`UrlExistenceResult`、`UrlExistenceBatchOptions`、`UrlExistenceBatchResult`、`UrlExtractOptions`、`CheckUrlsInTextOptions`、`CheckUrlsInTextResult` 类型

### Breaking Changes

- **配置层级调整**: 移除顶层 `upload` 和 `resize` 配置字段，迁移到 `rules.upload-images` 和 `rules.resize-image`。移除 `CmtxUploadConfig`、`CmtxResizeConfig`、`CmtxResizeDomain`、`DeleteConfig` 类型导出。移除 `CmtxConfig.upload` 和 `CmtxConfig.resize` 属性。移除 `SafeDeleteStrategy` 类导出（死代码）
- **Upload pipeline 重构**: 移除 `uploadLocalImageInMarkdown()`，改用 `executeUploadPipeline()` 直连。`UploadConfig.delete` 已移除（删除不是 upload 的职责）。`UploadPipelineInput.selection` 改为 `selections[]` 数组。`upload-context.ts` 已删除（`UploadContext` 内联到 `UploadProcessingState`）。`ConfigBuilder.delete()` / `noDelete()` 已移除。`buildPipelineResult` 签名变更（移除 `deleted` 和 `applied` 参数）。`DocumentAccessor.applyReplacements` 标记为 `@deprecated`
- **PresignedUrl 凭证重构**: `CmtxPresignedUrlDomain` 移除 `provider`、`bucket`、`region`、`accessKeyId`、`accessKeySecret` 内联凭证字段，`useStorage` 改为必填。`initializePresignedUrl` 签名从接收 `CmtxPresignedUrlConfig` 改为接收 `PresignedUrlResolvedOptions`
- **Result 字段重命名**: 所有操作结果类型的成功计数字段统一为 `succeeded`：`UploadResult.uploaded` → `succeeded`、`DownloadResult.success` → `succeeded`、`TransferResult.transferred` → `succeeded`
- **DeleteService 构造函数变更**: `constructor(config, logger?)` → `constructor(config = {})`，`logger` 已整合到 `DeleteServiceConfig` 中
- **UploadResult 类型更名**: 内部 `UploadResult` 重命名为 `InternalUploadResult`
- **DEFAULT_CONFIG 破坏性变更**: `upload-images.batchLimit` 重命名为 `concurrency`；`resize-image.availableWidths` 统一为 `widths`
- **移除 `CoreService`**: 移除 `CoreService`、`createCoreService`、`CoreServiceConfig`（薄包装无生产调用方）
- **移除 `IFileService`**: 移除内部接口，仅保留 `FileService` 类
- **`InternalUploadResult` 内部化**: 从 barrel 移除，标记 `@internal`
- **移除 `CounterService`**: `CounterService`、`CounterServiceConfig`、`CounterServiceImpl`、`createCounterService` 已删除。frontmatter-id Rule 现在要求通过 `peekCounterValue`/`commitCounterValue` 回调提供计数器值
- **`BuiltInServiceId` 和 `ServiceTypeMap` 清理**: 移除 `"counter"` 条目，仅剩 `"filesystem"`

### Changed

- **Service 拆分**: 拆分 AssetService 为 UploadService、DownloadAssetsService、TransferAssetsService，AssetService 保留为 deprecated 兼容层
- **Service 命名统一**: `DownloadAssetsService` → `DownloadService`，`TransferAssetsService` → `TransferService`
- **`baseDirectory` → `basePath`**: `UploadPipelineInput` 和 `uploadImagesInDocument()` 形参重命名，配合 `stat` 自动检测（文件和目录均可）
- **DeleteServiceConfig**: `workspaceRoot` 字段重命名为 `baseDirectory`
- **`resolveBaseDirectory`**: 新增工具函数，统一各入口的 baseDirectory 解析逻辑，支持绝对/相对路径。DeleteService 内部全部使用 `baseDirectory` 作为根目录
- **URL transformer**: `customDomain` 属性统一为 `domain`
- **上传和传输规则**: 统一 domain 配置，支持独立配置 sourceDomain / targetDomain
- **`parseStorages`**: 敏感字段明文时从抛错改为 `consoleLogger.warn`
- **`processMatchEntry`**: 拆分为更小的子函数，提高可维护性
- **`context.conflictReplaceCount`**: 替代 `applied` 计算 `replacedCount`
- **Config 模块清理**: 私有化零消费者导出（`ConfigValidator` 类、`ensureConfig`、`saveConfigToFile`、`substituteEnvVars`、`getConfigDirPath` 等）
- **内部类型私有化**: 私有化 Delete/Download/Transfer/Upload/shared/file 模块的零消费者内部类型
- **URL 检测函数迁移**: `detectStorageUrl`、`isStorageUrl` 迁移至 `@cmtx/storage`
- **DEFAULT_CONFIG**: 补全 `frontmatter-slug`、`cleanup-images`、`delete-image` 规则配置；修复 `frontmatter-date`、`frontmatter-updated` 默认值补全 `fieldName`；移除 phantom 参数 `imageAltTemplate`
- **`renderTemplate`**: 未定义的模板变量不再保留字面量占位符，改为替换为空字符串
- **命名模板**: 上传时如果 `namingTemplate` 中包含未知变量，通过 `Logger.warn` 输出警告
- **类型重命名**: `UrlExistence*` → `Check*` / `*Result` 系列
- **`removeUploadedLocals`**: 已从 pipeline 移除，pipeline 不再处理本地文件删除
- **Transfer types**: `InternalSourceConfig` / `InternalTargetConfig` 接口适配器替换凭证字段
- **Config loader**: 新增 template 模块加载
- **`IdGenerator.generateCounterValue()`**: 底层改用 `@cmtx/core` 的纯函数 `generateCounterValue()`

### Removed

- **AssetService**: 移除废弃的 `AssetService`、`createAssetService`、`AssetServiceConfig`
- **CoreService**: 移除 `CoreService`、`createCoreService`（薄包装无生产调用方）
- **IFileService**: 移除内部接口，仅保留 `FileService` 类
- **`InternalUploadResult`**: 从 barrel 移除，标记 `@internal`
- **`upload-service.ts`**: 移除遗留死代码
- **`upload-images` 默认配置**: 移除 `width: 800`（非规则参数）

### Fixed

- **配置模板**: 修复 `$schema` modeline 路径 `./.cmtx/config.schema.json` → `./config.schema.json`
- **配置模板**: `DEFAULT_CONFIG_TEMPLATE` 移除已废弃的顶层 `upload` 字段，改为 `rules.upload-images`（与 PLAN-035 配置层级调整保持一致）
- **`AssetService.deleteImage()`**: 修复空实现，现可正确删除本地图片
- **链接提取正则**: 修复行内代码格式 URL 尾随反引号问题 — 将反引号添加到 URL 终止字符列表
- **Schema 复制**: CLI `config init` 和 VS Code `initConfig` 中 schema 文件复制失败不再静默吞错误，改为显示警告信息

## [0.2.0-alpha.4] - 2026-05-17

### Changed

- **DeleteServiceConfig**: `workspaceRoot` 字段重命名为 `baseDirectory`
- **resolveBaseDirectory**: 新增工具函数，统一各入口的 baseDirectory 解析逻辑
- **DeleteService**: 内部全部使用 `baseDirectory` 作为根目录
- **Service 命名统一**: `DownloadAssetsService` → `DownloadService`，`TransferAssetsService` → `TransferService`
- **ValidationResult**: 新增 `ValidationResult` 类，`validateConfig()` 返回格式化验证结果
- **Config 模块清理**: 私有化零消费者导出（`ConfigValidator`、`ensureConfig` 等）
- **URL 检测函数迁移**: `detectStorageUrl`、`isStorageUrl` 迁移至 `@cmtx/storage`
- **IdGenerator**: 新增多策略 ID 生成类（slug/uuid/hash/FF1）
- **DEFAULT_CONFIG 补全**: 新增 `frontmatter-slug`、`cleanup-images`、`delete-image` 规则配置
- **UploadService**: `uploadImagesInDocument()` 新增 `options` 参数
- **DownloadService**: `downloadImages()` 新增 `options` 参数
- **TransferService**: `transferImages()` 新增 `options` 参数

### Removed

- **AssetService**: 移除废弃的 `AssetService`、`createAssetService`、`AssetServiceConfig`
- **IFileService**: 移除内部接口，仅保留 `FileService` 类
- **CoreService**: 移除 `CoreService`、`createCoreService` 薄包装

---

### Changed

- **DeleteServiceConfig**: Renamed `workspaceRoot` to `baseDirectory`
- **resolveBaseDirectory**: New utility function for unified baseDirectory resolution
- **DeleteService**: Internal usage migrated to `baseDirectory`
- **Service Naming**: `DownloadAssetsService` → `DownloadService`, `TransferAssetsService` → `TransferService`
- **ValidationResult**: Added `ValidationResult` class for formatted validation output
- **Config Module Cleanup**: Privatized zero-consumer exports (`ConfigValidator`, `ensureConfig`, etc.)
- **URL Detection Migration**: `detectStorageUrl`, `isStorageUrl` moved to `@cmtx/storage`
- **IdGenerator**: New multi-strategy ID generator (slug/uuid/hash/FF1)
- **DEFAULT_CONFIG**: Added `frontmatter-slug`, `cleanup-images`, `delete-image` rule configs
- **UploadService**: Added `options` parameter to `uploadImagesInDocument()`
- **DownloadService**: Added `options` parameter to `downloadImages()`
- **TransferService**: Added `options` parameter to `transferImages()`

### Removed

- **AssetService**: Removed deprecated `AssetService`, `createAssetService`, `AssetServiceConfig`
- **IFileService**: Removed internal interface, kept `FileService` class only
- **CoreService**: Removed `CoreService`, `createCoreService` thin wrappers

## [0.2.0-alpha.3] - 2026-05-06

### Added

- **Domain Config**: 统一上传和传输规则的 domain 配置，支持独立配置 sourceDomain / targetDomain
- **Config Template**: 新增 `config/template.ts` 模块，提供模板工具函数
- **Upload Target Domain**: Upload service 支持目标 domain 配置
- **Template Module Loading**: Config loader 新增 template 模块加载

### Changed

- **URL Transformer**: `customDomain` 属性统一为 `domain`
- **Transfer Types**: `InternalSourceConfig` / `InternalTargetConfig` 接口适配器替换凭证字段

---

### Added

- **Domain Config**: Unified upload and transfer rule domain config, supports independent sourceDomain / targetDomain
- **Config Template**: New `config/template.ts` module with template utilities
- **Upload Target Domain**: Upload service supports target domain configuration
- **Template Module Loading**: Config loader now loads template modules

### Changed

- **URL Transformer**: `customDomain` property consolidated to `domain`
- **Transfer Types**: `InternalSourceConfig` / `InternalTargetConfig` adapters replace inline credential fields

## [0.2.0-alpha.2] - 2026-05-05

### Breaking Changes

- **配置层级调整**: 移除顶层 `upload` 和 `resize` 配置字段，迁移到 `rules.upload-images` 和 `rules.resize-image`
- **移除类型导出**: `CmtxUploadConfig`、`CmtxResizeConfig`、`CmtxResizeDomain`、`DeleteConfig`、`SafeDeleteStrategy`
- **Upload pipeline 重构**: `UploadConfig.delete`、`UploadPipelineInput.selection`、`upload-context.ts`、`ConfigBuilder.delete()` / `noDelete()` 已移除。`uploadLocalImageInMarkdown()` 已移除，改用 `executeUploadPipeline()`。`buildPipelineResult` 签名变更（移除 `deleted` 和 `applied` 参数）
- **PresignedUrl 凭证重构**: `CmtxPresignedUrlDomain` 移除 `provider`、`bucket`、`region`、`accessKeyId`、`accessKeySecret` 内联凭证字段，`useStorage` 改为必填。`initializePresignedUrl` 签名变更

### Added

- **URL 存在性检测**: 新增 `checkUrlExists()`（单 URL）和 `checkUrlExistsBatch()`（批量）函数，支持超时控制、自定义请求头和 HEAD 降级策略
- **文本 URL 提取**: 新增 `extractUrlsFromText()` 和 `checkUrlsInText()` 函数，从文本中提取 URL 并批量检测
- **JSON Schema 生成**: 从 TypeScript 类型自动生成 `cmtx.schema.json`，构建时产出，配置模板首行添加 `$schema` modeline
- **类型迁移**: 从 `@cmtx/core` 迁入 `DeletionStrategy`、`DeleteFileOptions`、`DeleteFileResult`、`FileReplaceResult`、`DirectoryReplaceResult` 类型定义
- **Service 层**: 新增 `CoreService`、`createCoreService`、`Service<TConfig>` 接口、`AssetService`、`AssetServiceConfig`、`CoreServiceConfig` 公共导出
- **清理未引用图片**: 新增 `DeleteService.pruneDirectory()` 方法及 `PruneOptions`、`PruneEntry`、`PruneResult` 类型
- **服务拆分**: 拆分 AssetService 为 UploadService（单存储上传）、DownloadAssetsService（多存储下载）、TransferAssetsService（跨存储转移），AssetService 保留为 deprecated 兼容层
- **download-images**: 新增 `download-images` 默认配置到 `DEFAULT_CONFIG` 和模板
- **HEAD 降级策略**: HEAD 请求返回 405/501 时自动降级为 GET + `Range: bytes=0-0`

### Changed

- **配置模板**: `$schema` modeline 路径修复 `./.cmtx/config.schema.json` -> `./config.schema.json`
- **配置模板**: `DEFAULT_CONFIG_TEMPLATE` 移除废弃顶层 `upload` 字段，改为 `rules.upload-images`
- **`baseDirectory` -> `basePath`**: `UploadPipelineInput` 和 `uploadImagesInDocument()` 形参重命名，配合 `stat` 自动检测
- **`renderTemplate`**: 未定义的模板变量不再保留字面量占位符，改为替换为空字符串
- **命名模板**: 未知变量通过 `Logger.warn` 输出警告
- **`parseStorages`**: 敏感字段明文时从抛错改为 `consoleLogger.warn`
- Schema 复制失败不再静默吞错误，改为显示警告信息

### Fixed

- **`AssetService.deleteImage()`**: 修复空实现，现可正确删除本地图片
- 移除 `upload-service.ts` 遗留死代码
- 移除 `upload-images` 默认配置中的 `width: 800`（非规则参数）

---

### Breaking Changes

- **Config restructuring**: Removed top-level `upload` and `resize` config fields, migrated to `rules.upload-images` and `rules.resize-image`
- **Type exports removed**: `CmtxUploadConfig`, `CmtxResizeConfig`, `CmtxResizeDomain`, `DeleteConfig`, `SafeDeleteStrategy`
- **Upload pipeline refactored**: `UploadConfig.delete`, `UploadPipelineInput.selection`, `upload-context.ts`, `ConfigBuilder.delete()`/`noDelete()` removed. `uploadLocalImageInMarkdown()` removed, use `executeUploadPipeline()` instead. `buildPipelineResult` signature changed
- **PresignedUrl credential refactoring**: `CmtxPresignedUrlDomain` inline credential fields removed, `useStorage` now required. `initializePresignedUrl` signature changed

### Added

- **URL existence check**: New `checkUrlExists()` (single URL) and `checkUrlExistsBatch()` (batch) functions with timeout control, custom headers, and HEAD fallback strategy
- **Text URL extraction**: New `extractUrlsFromText()` and `checkUrlsInText()` functions for extracting and checking URLs from text
- **JSON Schema generation**: Auto-generated `cmtx.schema.json` from TypeScript types, `$schema` modeline added to config template
- **Type migration**: `DeletionStrategy`, `DeleteFileOptions`, `DeleteFileResult`, `FileReplaceResult`, `DirectoryReplaceResult` types moved from `@cmtx/core`
- **Service layer**: New `CoreService`, `createCoreService`, `Service<TConfig>` interface, `AssetService`, `AssetServiceConfig`, `CoreServiceConfig` public exports
- **Unreferenced image cleanup**: New `DeleteService.pruneDirectory()` method with `PruneOptions`, `PruneEntry`, `PruneResult` types
- **Service split**: AssetService split into UploadService, DownloadAssetsService, TransferAssetsService; AssetService retained as deprecated compatibility layer
- **download-images**: Default configuration added to `DEFAULT_CONFIG` and template
- **HEAD fallback**: Auto-fallback from HEAD to GET + `Range: bytes=0-0` on 405/501

### Changed

- **Config template**: Fixed `$schema` modeline path `./.cmtx/config.schema.json` -> `./config.schema.json`
- **Config template**: Removed deprecated top-level `upload` field from `DEFAULT_CONFIG_TEMPLATE`
- **`baseDirectory` -> `basePath`**: `UploadPipelineInput` and `uploadImagesInDocument()` parameter renamed for `stat` auto-detection
- **`renderTemplate`**: Undefined template variables replaced with empty string instead of literal placeholders
- **Naming template**: Unknown variables now log warning via `Logger.warn`
- **`parseStorages`**: Plaintext sensitive fields now warn instead of throwing
- Schema copy failures now show warning instead of silent error

### Fixed

- **`AssetService.deleteImage()`**: Fixed empty implementation, now correctly deletes local images
- Removed dead code in `upload-service.ts`
- Removed `width: 800` from `upload-images` default config (not a rule parameter)

## [0.1.1-alpha.1] - 2026-04-30

### Added

- **Storage Pool**: 支持多存储后端配置（v2），存储配置重构
- **进度追踪**: 新增上传进度跟踪功能（`ProgressTracker`）
- **冲突处理**: 上传冲突处理策略（`conflictResolution`），可配置覆盖/跳过/重命名
- **完成统计**: 上传完成后输出详细统计信息（成功/失败/跳过数量）
- **环境变量替换**: 支持配置中的 `${ENV_VAR}` 环境变量替换
- **临时目录管理**: 新增临时文件目录管理工具
- **FileService**: 新增文件服务模块，替代直接的 `@cmtx/core` 函数调用
- **DeleteService**: 新增删除服务模块，封装文件删除逻辑
- **AssetService**: 新增资产管理服务模块

### Changed

- **配置架构**: 配置验证和加载逻辑从 VS Code 扩展迁移至 `@cmtx/asset`，配置集中管理
- **日志系统**: 日志回调从函数类型 `LoggerCallback` 变更为对象类型 `Logger`（`.debug()/.info()/.error()`），破坏性变更
- **命名模板**: 优化命名模板渲染，支持更多内置变量
- **类型重命名**: `StorageOptions` -> `StorageConfig`、`DeleteOptions` -> `DeleteConfig`、`ReplaceOptions` -> `ReplaceConfig`、`EventOptions` -> `EventConfig`（保留类型别名以兼容旧代码）
- **Uploader API**: 移除 `UploadOptions | LoggerCallback` 第三参数重载，仅保留对象参数形式
- 更新 Vitest 配置，简化 workspace 定义

### Removed

- **renderTemplateImage**: 移除 `renderTemplateImage()` 方法，改为委托 `@cmtx/template` 的 `renderTemplate()` 并传入 `emptyString: "preserve"` 选项

### Fixed

- 修复多图片替换时的位置偏移 bug

---

### Added

- **Storage Pool**: Support for multi-storage backend configuration (v2), storage config refactored
- **Progress Tracking**: Upload progress tracking (`ProgressTracker`)
- **Conflict Resolution**: Upload conflict resolution strategy (`conflictResolution`) with overwrite/skip/rename options
- **Completion Stats**: Detailed upload statistics upon completion (success/failure/skip counts)
- **Env Var Substitution**: Support for `${ENV_VAR}` environment variable substitution in config
- **Temp Directory Management**: Temporary file directory management utility
- **FileService**: New file service module, replacing direct `@cmtx/core` function calls
- **DeleteService**: New delete service module encapsulating file deletion logic
- **AssetService**: New asset management service module

### Changed

- **Config Architecture**: Config validation and loading logic migrated from VS Code extension to `@cmtx/asset` for centralized management
- **Logger**: Logger callback changed from function type `LoggerCallback` to object type `Logger` (`.debug()/.info()/.error()`), breaking change
- **Naming Template**: Optimized naming template rendering with more built-in variables
- **Type Renames**: `StorageOptions` -> `StorageConfig`, `DeleteOptions` -> `DeleteConfig`, `ReplaceOptions` -> `ReplaceConfig`, `EventOptions` -> `EventConfig` (type aliases preserved for backward compatibility)
- **Uploader API**: Removed `UploadOptions | LoggerCallback` third-parameter overload, only object parameter form retained
- Updated Vitest config, simplified workspace definition

### Removed

- **renderTemplateImage**: Removed `renderTemplateImage()` method, delegates to `@cmtx/template`'s `renderTemplate()` with `emptyString: "preserve"` option

### Fixed

- Fixed position offset bug during multi-image replacement

## [0.1.2-alpha.0] - 2026-05-17

### Breaking Changes

- **ConfigAdapter**: 移除 `getDeduplicateEnabled()` 方法
- **TransferConfig**: 移除 `namingStrategy` 属性，使用 `namingTemplate` 替代

### Migration Guide

- 移除对 `ConfigAdapter.getDeduplicateEnabled()` 的调用（该方法始终返回 true）
- 将 `namingStrategy` 配置替换为 `namingTemplate`：

  ```typescript
  // 旧配置
  {
    namingStrategy: "preserve";
  }

  // 新配置
  {
    namingTemplate: "{name}{ext}";
  }
  ```

## 0.1.0 - 2026-01-22

### 核心功能

- `analyzeImages`: 分析本地图片引用，统计文件大小和引用情况
- `uploadImage`: 上传单个图片并自动替换 Markdown 引用
- `uploadAndReplace`: 批量上传所有本地图片（串行执行，支持错误恢复）

### 适配器

- `AliOSSAdapter`: 阿里云 OSS 存储适配器实现

### 功能特性

- 路径安全验证（所有操作限制在 projectRoot 内）
- 文件大小限制（默认 10MB，可配置）
- 扩展名白名单过滤（默认支持 jpg/jpeg/png/gif/svg/webp）
- 事件回调机制（scan/upload/replace/complete 等事件）
- Dry-run 模式支持（预览而不实际执行）
- 可选的 logger 回调（调试和监控）
- 上传前缀配置（组织 OSS 文件结构）

### 类型定义

- `IStorageAdapter`: 存储适配器接口（支持自定义实现）
- `UploadOptions`: 上传选项配置
- `UploadEvent`: 事件类型定义
- `UploadResult`: 单个文件上传结果
- `UploadAnalysis`: 图片分析结果

### 文档和示例

- 完整的 README 文档（中文）
- 4 个使用示例：
  - 分析本地图片引用
  - 上传单个图片
  - 批量上传
  - 阿里云 OSS 完整示例
- TypeScript 类型声明和 JSDoc 注释

### 测试

- 10 个测试用例全部通过
- 覆盖核心功能、路径验证、事件回调、错误处理

### 依赖

- 依赖 @cmtx/core（workspace）
- ali-oss 作为 peerDependency（可选）

---

### Core Features

- `analyzeImages`: Analyze local image references, report file sizes and reference counts
- `uploadImage`: Upload a single image and automatically replace Markdown references
- `uploadAndReplace`: Batch upload all local images (serial execution with error recovery)

### Adapters

- `AliOSSAdapter`: Alibaba Cloud OSS storage adapter implementation

### Features

- Path safety validation (all operations scoped within projectRoot)
- File size limit (default 10MB, configurable)
- Extension whitelist filtering (supports jpg/jpeg/png/gif/svg/webp by default)
- Event callback mechanism (scan/upload/replace/complete events)
- Dry-run mode support (preview without actual execution)
- Optional logger callback (debugging and monitoring)
- Upload prefix configuration (organize OSS file structure)

### Type Definitions

- `IStorageAdapter`: Storage adapter interface (supports custom implementations)
- `UploadOptions`: Upload option configuration
- `UploadEvent`: Event type definitions
- `UploadResult`: Single file upload result
- `UploadAnalysis`: Image analysis result

### Documentation and Examples

- Complete README documentation (Chinese)
- 4 usage examples:
  - Analyze local image references
  - Upload a single image
  - Batch upload
  - Alibaba Cloud OSS complete example
- TypeScript type declarations and JSDoc comments

### Tests

- 10 test cases all passing
- Covers core functionality, path validation, event callbacks, error handling

### Dependencies

- Depends on @cmtx/core (workspace)
- ali-oss as peerDependency (optional)
