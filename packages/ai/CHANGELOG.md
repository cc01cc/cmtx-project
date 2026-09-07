# @cmtx/ai 更新日志 / Changelog

## 0.1.8

### Patch Changes

- Updated dependencies [5e5026d]
  - @cmtx/asset@0.6.2

## [0.1.7] - 2026-09-06

### Patch Changes

- Updated dependencies
  - @cmtx/asset@0.6.1

## [0.1.6] - 2026-09-06

### Patch Changes

- Updated dependencies [aa52bed]
- Updated dependencies
  - @cmtx/asset@0.6.0

## [0.1.5] - 2026-08-22

> 本次无用户可见变更，仅更新了内部依赖版本。

## [0.1.4] - 2026-07-27

### Fixed

- **可选 peer 依赖导入崩溃（传递修复）**: 升级 `@cmtx/asset` 至 0.4.2（含底层 `@cmtx/storage` 0.2.1）
  不使用腾讯 COS 时导入本包不再因底层静态 import `cos-nodejs-sdk-v5` 而崩溃

---

### Fixed

- **Optional peer import crash (transitive fix)**: Upgraded `@cmtx/asset` to 0.4.2 (includes underlying `@cmtx/storage` 0.2.1)
  Importing this package without Tencent COS no longer crashes due to the underlying static import of `cos-nodejs-sdk-v5`

## [0.1.3] - 2026-07-27

### Changed

- 更新依赖版本: `@cmtx/asset` 至 0.4.1

---

### Changed

- Updated dependencies: `@cmtx/asset` to 0.4.1

## [0.1.2] - 2026-07-26

### Changed

- 更新依赖版本: `@cmtx/asset` 至 0.4.0，`@cmtx/core` 至 0.4.1

---

### Changed

- Updated dependencies: `@cmtx/asset` to 0.4.0, `@cmtx/core` to 0.4.1

## [0.1.1] - 2026-07-01

### Changed

- **依赖更新**: 更新 `@cmtx/asset` 至 0.3.0

---

### Changed

- **Dependency Update**: Updated `@cmtx/asset` to 0.3.0

## [0.1.0] - 2026-06-16

### Added

- 新增 `@cmtx/ai` 包，提供 AI 驱动的 slug 生成能力
  - 实现三种 slug 生成策略：transform（转换）、extract（提取）、ai（AI 生成）
  - 集成 Vercel AI SDK，支持 DeepSeek、OpenAI 等 Provider
  - 新增 `generateSlug()` API，支持自定义模型和 Provider 配置
  - 新增 `tsdown.config.ts`，支持 CJS 和 ESM 双格式构建

### Changed

- AI 配置类型 `AIConfig` / `AIModelConfig` / `AIProvider` 移至 `@cmtx/asset`（`@cmtx/ai` 改为 re-export）
  - rule-engine / cli / vscode：更新 Service 重命名后的 import
  - vscode-extension：移除本地重复的 `env-substitution.ts`（ConfigLoader 内部已处理环境变量替换）
- `SLUG_PROMPT_TEMPLATE` 标记 `@internal`，停止公开导出

## [0.1.0-alpha.2] - 2026-05-17

### Changed

- **AI 配置类型迁移**: `AIConfig` / `AIModelConfig` / `AIProvider` 移至 `@cmtx/asset`
- **Service Import 更新**: 更新 Service 重命名后的 import 路径

### Fixed

- **SLUG_PROMPT_TEMPLATE**: 标记 `@internal`，停止公开导出

---

### Changed

- **AI Config Migration**: `AIConfig`, `AIModelConfig`, `AIProvider` moved to `@cmtx/asset`
- **Service Import Update**: Updated import paths after Service renaming

### Fixed

- **SLUG_PROMPT_TEMPLATE**: Marked `@internal`, stopped public export

## [0.1.0-alpha.1] - 2026-05-06

### Added

- **AI Slug Generation**: 新增 `@cmtx/ai` 包，提供 AI 驱动的 slug 生成能力
  - 实现三种 slug 生成策略：transform（转换）、extract（提取）、ai（AI 生成）
  - 集成 Vercel AI SDK，支持 DeepSeek、OpenAI 等 Provider
  - 新增 `generateSlug()` API，支持自定义模型和 Provider 配置
  - 支持 CJS 和 ESM 双格式构建

---

### Added

- **AI Slug Generation**: New `@cmtx/ai` package for AI-powered slug generation
  - Three strategies: transform, extract, and AI generation
  - Integrated with Vercel AI SDK, supporting DeepSeek, OpenAI, and other providers
  - New `generateSlug()` API with custom model and provider configuration
  - Supports CJS and ESM dual-format builds
