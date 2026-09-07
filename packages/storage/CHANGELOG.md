# @cmtx/storage 更新日志 / Changelog

## 0.4.2

### Patch Changes

- 5e5026d: Unify credential resolution through `ConfigLoader.resolveStorageAdapter` (PLAN-279)

  - CLI `image copy/move/presign` and `file upload` no longer assemble credentials inline; `copy`/`move` also discover the default config file when `--config` is omitted (same as `upload`/`presign`). `--provider` now only takes effect in the no-config-file fallback.
  - VS Code extension builds credentials via `@cmtx/storage` instead of hand-mapped fields; this fixes Tencent COS credentials always being empty in the extension (wrong key names).
  - MCP `upload` tools fall back to the config file (incl. `.cmtx/.env`) when JSON-RPC args and `process.env` are incomplete.
  - Fix integration-test helper reading `TEST_CMTX_*` values with the wrong keys.
  - `loadConfigFromFile` no longer substitutes twice; `loadFromFile` no longer mutates loader options.

## [0.4.1] - 2026-09-06

### Patch Changes

- 修复 Windows 路径处理：getObjectMeta 兼容 SDK v3 小写 headers；analyzeDirectory 引用去重与 glob 输出路径归一化，修复 orphan 误判；isUniqueId 的 glob pattern 分隔符归一化。

## [0.4.0] - 2026-09-06

### Minor Changes

- 安全升级 `cos-nodejs-sdk-v5` 至 3.0.0，移除旧 `request` / `fast-xml-parser` COS 依赖链；保留 `StorageAdapter` API，并覆盖 SDK v3 签名行为回归。
  - 升级 optional `sharp` 至 0.35.x，修复旧 libvips 依赖审计风险。

## [0.3.0] - 2026-08-22

### Added

- **Bundle 中性上传目标**：新增 `bundle-upload` 模块 `uploadBundle`（复用 `AliyunOSSAdapter`，`endpoint` 支持内网 `cc01cc-ew.oss-cn-hangzhou-internal.aliyuncs.com`，locator 仅 `key`，bucket 服务端 pin）

---

### Added

- **Bundle Neutral Upload Target**: Added `bundle-upload` module `uploadBundle` (reuses `AliyunOSSAdapter`, `endpoint` supports internal `cc01cc-ew.oss-cn-hangzhou-internal.aliyuncs.com`, locator is `key` only with server-pinned bucket)

## [0.2.1] - 2026-07-27

### Fixed

- **可选 peer 依赖按需加载**: `createAdapter` 工厂改为在 switch 分支内动态导入 `ali-oss` / `cos-nodejs-sdk-v5`，不再顶层静态 import
  不使用腾讯 COS 的消费方导入 `@cmtx/storage` 时不再因缺少 `cos-nodejs-sdk-v5` 而崩溃，可选 peer 真正可选；CJS/ESM 双产物均兼容

---

### Fixed

- **On-demand optional peer loading**: `createAdapter` now dynamically imports `ali-oss` / `cos-nodejs-sdk-v5` inside switch branches instead of top-level static imports
  Consumers not using Tencent COS no longer crash on a missing `cos-nodejs-sdk-v5` when importing `@cmtx/storage`; optional peers are truly optional; compatible with both CJS and ESM builds

## [0.2.0] - 2026-06-16

### Changed

- 新增 URL 检测工具迁移入口（`detectStorageUrl`、`isStorageUrl`、`isSignedUrl` 等）
  - 私有化零消费者导出（`StorageServiceConfig`、`TencentCredentials`、`CredentialConfig`）
- ## SPRINT-015: API 统一 - @cmtx/storage

  ### Breaking Changes

  - **`CosAdapterConfig` 属性重命名**: 统一为 camelCase
    - `Bucket` → `bucket`
    - `Region` → `region`

  ### Migration Guide

  ```typescript
  // Before
  const adapter = new TencentCOSAdapter(client, {
    Bucket: "my-bucket",
    Region: "ap-guangzhou",
  });

  // After
  const adapter = new TencentCOSAdapter(client, {
    bucket: "my-bucket",
    region: "ap-guangzhou",
  });
  ```

- **`IStorageAdapter` → `StorageAdapter`**: 移除 `I` 前缀，符合 DEV-013 命名规范。
  - **`AliOSSAdapter` → `AliyunOSSAdapter`**: 统一前缀与 `AliyunCredentials` 一致。
  - **`AliOSSClient` → `AliyunOSSClient`**: 同上。
  - **`CosAdapterConfig` → `TencentCOSAdapterConfig`**: 统一前缀与 `TencentCOSAdapter` 一致。
  - **新增 `TencentCredentials` 导出**: 补充腾讯云凭证类型到 barrel 导出。
  - **新增 `CredentialConfig` 导出**: 补充凭证配置类型到 barrel 导出。
- 移除 pnpm catalog 依赖声明，改用直接版本号

### Removed

- ## SPRINT-010 Phase 5: 过时 API 残余清理

  ### Breaking Changes

  - **移除 `CallbackService` / `CallbackServiceConfig`**: 零消费者，原始回调场景已被配置驱动策略替代
  - **移除 `PresignedUrlService` / `PresignedUrlServiceConfig`**: 仅有接口无实现，属于死代码路径
  - **移除 `StorageService` / `StorageServiceConfig` (rule-engine 版)**: 与 @cmtx/storage 重复设计，零消费者
  - **移除 `RuleExecutionError` 公开导出**: 零外部消费者，保留类定义供内部使用
  - **移除 `SLUG_PROMPT_TEMPLATE` 公开导出**: 内部实现细节

  ### Migration Guide

  - `CallbackService` 移除：冲突处理改为 `conflictStrategy` 配置
  - `PresignedUrlService` 移除：无影响（从未有实现）
  - `StorageService` 移除：使用 @cmtx/storage 的 StorageAdapter 接口
  - `RuleExecutionError` 移除：catch 通用 `Error` 即可
  - `SLUG_PROMPT_TEMPLATE` 移除：直接调用 `generateSlug()`

## [0.2.0-alpha.3] - 2026-05-17

### Changed

- **URL 检测工具**: 新增 `detectStorageUrl`、`isStorageUrl`、`isSignedUrl` 等 URL 检测函数
- **导出清理**: 私有化零消费者导出（`StorageServiceConfig`、`TencentCredentials`、`CredentialConfig`）

---

### Changed

- **URL Detection Tools**: Added `detectStorageUrl`, `isStorageUrl`, `isSignedUrl` and other URL detection functions
- **Export Cleanup**: Privatized zero-consumer exports (`StorageServiceConfig`, `TencentCredentials`, `CredentialConfig`)

## [0.1.1-alpha.1] - 2026-04-30

### Added

- `CloudStorageConfig` 新增可选 `storageId` 字段，用于标识存储实例
- 新增 `StorageServiceConfig` 包装接口，用于封装存储服务配置
- `IStorageAdapter` 接口新增可选方法 `list(prefix: string): Promise<string[]>`，支持对象列表列举

### Fixed

- 修复无效的动态导入（`INEFFECTIVE_DYNAMIC_IMPORT` 警告）
- 修复 AliOSSAdapter `signatureUrl` 调用方式：`client.signatureUrl()` 为同步方法，移除多余的 `await`

### Changed

- 清理兼容性导出，移除冗余的重新导出

---

### Added

- Add optional `storageId` field to `CloudStorageConfig` for storage instance identification
- Add `StorageServiceConfig` wrapper interface for storage service configuration
- Add optional method `list(prefix: string): Promise<string[]>` to `IStorageAdapter` interface

### Fixed

- Fix ineffective dynamic import (`INEFFECTIVE_DYNAMIC_IMPORT` warning)
- Fix AliOSSAdapter `signatureUrl` call: `client.signatureUrl()` is synchronous, remove redundant `await`

### Changed

- Clean up compatibility exports, remove redundant re-exports

## 0.1.0 - 2026-04-11

### 初始发布

#### 核心功能

- **阿里云 OSS 适配器** (`AliOSSAdapter`)

  - 文件上传 (`upload`)
  - 缓冲区上传 (`uploadBuffer`)
  - 文件下载 (`downloadToFile`)
  - 获取对象元数据 (`getObjectMeta`)
  - 检查对象是否存在 (`exists`)
  - 删除对象 (`delete`)
  - 生成预签名 URL (`getSignedUrl`)
  - 构建对象 URL (`buildUrl`)

- **腾讯云 COS 适配器** (`TencentCOSAdapter`)

  - 文件上传 (`upload`)
  - 缓冲区上传 (`uploadBuffer`)
  - 文件下载 (`downloadToFile`)
  - 获取对象元数据 (`getObjectMeta`)
  - 检查对象是否存在 (`exists`)
  - 删除对象 (`delete`)
  - 生成预签名 URL (`getSignedUrl`)
  - 构建对象 URL (`buildUrl`)

- **工厂函数** (`createAdapter`)
  - 支持根据凭证类型自动创建对应适配器
  - 支持阿里云 OSS 和腾讯云 COS

#### 类型定义

- `IStorageAdapter` - 存储适配器接口
- `AdapterUploadResult` - 上传结果类型
- `ObjectMeta` - 对象元数据类型
- `CloudProvider` - 云服务提供商类型
- `AliyunCredentials` - 阿里云凭证类型
- `TencentCredentials` - 腾讯云凭证类型
- `CloudCredentials` - 联合凭证类型
- `UploadBufferOptions` - 缓冲区上传选项

#### 技术特性

- **ESM / TypeScript** - 使用 ES 模块和 TypeScript
- **零运行时依赖** - 仅使用 peerDependencies
- **完整的类型定义** - 所有 API 都有完整的类型支持
- **子路径导入** - 支持按需导入特定适配器
- **TypeDoc 文档** - 自动生成 API 文档至 `docs/api/`

#### 测试覆盖

- 56 个单元测试，覆盖所有核心功能
- 支持集成测试（需要真实云存储凭证）

---

### Initial Release

#### Core Features

- **Aliyun OSS Adapter** (`AliOSSAdapter`)

  - File upload (`upload`)
  - Buffer upload (`uploadBuffer`)
  - File download (`downloadToFile`)
  - Get object metadata (`getObjectMeta`)
  - Check object existence (`exists`)
  - Delete object (`delete`)
  - Generate signed URL (`getSignedUrl`)
  - Build object URL (`buildUrl`)

- **Tencent Cloud COS Adapter** (`TencentCOSAdapter`)

  - File upload (`upload`)
  - Buffer upload (`uploadBuffer`)
  - File download (`downloadToFile`)
  - Get object metadata (`getObjectMeta`)
  - Check object existence (`exists`)
  - Delete object (`delete`)
  - Generate signed URL (`getSignedUrl`)
  - Build object URL (`buildUrl`)

- **Factory Function** (`createAdapter`)
  - Auto-create adapter based on credential type
  - Supports Aliyun OSS and Tencent Cloud COS

#### Type Definitions

- `IStorageAdapter` - Storage adapter interface
- `AdapterUploadResult` - Upload result type
- `ObjectMeta` - Object metadata type
- `CloudProvider` - Cloud provider type
- `AliyunCredentials` - Aliyun credential type
- `TencentCredentials` - Tencent Cloud credential type
- `CloudCredentials` - Union credential type
- `UploadBufferOptions` - Buffer upload options

#### Technical Features

- **ESM / TypeScript** - ES modules and TypeScript
- **Zero runtime dependencies** - peerDependencies only
- **Complete type definitions** - Full type support for all APIs
- **Sub-path imports** - Import specific adapters on demand
- **TypeDoc documentation** - Auto-generated API docs at `docs/api/`

#### Test Coverage

- 56 unit tests covering all core functionality
- Integration test support (requires real cloud storage credentials)
