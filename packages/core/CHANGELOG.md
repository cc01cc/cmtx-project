# @cmtx/core 更新日志 / Changelog

## [0.4.1] - 2026-07-26

### Changed

- **js-yaml 升级**: 升级至 5.2.2，适配 API 变更（`quotingType` → `quoteStyle`），Frontmatter YAML 输出使用双引号保持一致
- 移除 `@types/js-yaml` 依赖（js-yaml 5 已内置类型声明）

---

### Changed

- **js-yaml Upgrade**: Upgraded to 5.2.2, adapted API changes (`quotingType` → `quoteStyle`), Frontmatter YAML now consistently outputs double quotes
- Removed `@types/js-yaml` dependency (js-yaml 5 ships its own types)

## [0.4.0] - 2026-06-16

### Breaking Changes

- **`filterImages` 签名变更**: 移除了单独的 `logger` 参数，`logger` 已整合到 `ImageFilterOptions` 中
- **`replaceImages` → `updateImageRefs`**: 函数重命名，参数 `rules` 统一为 `options`
- **`convertMarkdownImageToHtml` → `toHtmlImage`**: 函数重命名
- **`setImageDimensions` 参数重命名**: `attrs` → `attributes`
- **移除 `CounterService`**: `CounterService`、`CounterServiceConfig`、`CounterServiceImpl`、`createCounterService` 已删除。frontmatter-id Rule 通过 `peekCounterValue`/`commitCounterValue` 回调注入计数器值
- **`BuiltInServiceId` 和 `ServiceTypeMap` 清理**: 移除 `"counter"` 条目，仅剩 `"filesystem"`
- `FrontmatterValue` 类型扩展为 `string | number | boolean | null | FrontmatterValue[]`
- `upsertFrontmatterFields` 签名更新为 `Record<string, FrontmatterValue>`
- `filterImagesInText` → `filterImages`
- `replaceImagesInText` → `replaceImages`
- `parseFrontmatter` → `splitFrontmatter`
- `FrontmatterParseResult` → `SplitFrontmatterResult`
- `deleteFrontmatterFields` 删除全部字段后保留空 `---\n---` 块（不再自动移除）
- 所有函数不再依赖 `fs` / `path` 模块（core 成为纯文本库）

### Migration Guide

**Before:**

```typescript
import { filterImages, Logger } from "@cmtx/core";
const images = filterImages(markdown, { mode: "web" }, logger);
```

**After:**

```typescript
import { filterImages } from "@cmtx/core";
const images = filterImages(markdown, { mode: "web", logger });
```

frontmatter-id Rule 的计数器必须通过配置回调注入：

```typescript
const counterValues: Record<string, number> = {};
await engine.executeRule("frontmatter-id", context, {
  template: "{counter_global}",
  counter: { global: { length: 6, radix: 36 } },
  peekCounterValue: async (id: string) => counterValues[id] ?? 0,
  commitCounterValue: async (id: string) => {
    counterValues[id] = (counterValues[id] ?? 0) + 1;
  },
});
```

### Added

- `sortByOrder()` — 按 `sidebar_order` + title 对文档条目排序
- `setImageDimensions(html, attributes?)` — 设置 HTML img 标签的 width/height 属性（从 rule-engine 下沉）
- `extractFrontmatter(md)` — 纯文本提取 frontmatter 内容
- `LuhnAlgorithm` 类（Luhn 校验码算法）
- `generateCounterValue(value, config?)` — 纯函数，格式化数字为指定长度和进制的字符串
- `convertMarkdownImageToHtml(md, attrs?)` — 扩展支持自定义属性

### Removed

- `DeletionStrategy`、`DeleteFileOptions`、`DeleteFileResult` 类型导出（迁移至 `@cmtx/asset`）
- `FileReplaceResult`、`DirectoryReplaceResult` 类型导出（迁移至 `@cmtx/asset`）
- `ImageElement`、`WidthDirection`、`DocumentMetadata`、`MetadataExtractOptions` 类型
- `parseImageElements`、`parseImagesMdSingleline`、`parseImagesHtmlSingleline`
- `detectImageWidth`、`resizeImageWidth`、`detectCurrentWidth`、`calculateTargetWidth`
- `extractMetadata`、`extractTitleFromMarkdown`、`replaceAltVariables`
- `convertMarkdownImageToHtmlWithWidth`
- 整个 `monitoring.ts` 模块：`PerformanceMonitor`、`MetricsCollector`、`SystemMetrics`、`ExtensionMetrics`、`LogEntry`、`LogConfig`
- `CounterService`、`CounterServiceConfig`、`CounterServiceImpl`、`createCounterService`
- `services/` 目录（CoreService、Service 接口迁移至 `@cmtx/asset`）
- 私有化零外部消费者的导出：`METADATA_REGEX`、`findAllMatches`、`replaceWithMultipleRegex`、`isLocalAbsolutePath`、`isPathInside`、`parseUrlSafe`、`generateFrontmatterYaml`、`CoreError`、`ErrorCode`、`dummyLogger` 及 20+ 关联内部类型
- `updateImageAttribute` 内部化
- `normalizePath`、`isValidUrl`、`isWebSource` 内部化

### Changed

- `normalizeFrontmatterValues` 不再静默丢弃 number/boolean 类型
- `generateFrontmatterYaml` 替换为 `js-yaml.dump`，删除约 40 行自定义序列化器代码（`needsQuoting`, `formatValue` 等）
- `applyReplacementOps` 参数从 `ops` 重命名为 `options`
- `setImageDimensions` 类型收窄：`attrs` 从 `Record<string, string>` 改为 `{ width?: string; height?: string }`
- 移除 pnpm catalog 依赖声明，改用直接版本号
- DEV-013 重构为三层结构：Part 1 通用函数规范（§1-4）、Part 2 API 规范（§5-9）、Part 3 Review Checklist（§10）
- 吸收 SPRINT-009/015/010 + ADR-011 规范内容：P5/P8 补充、5 个 DECISION、导出策略、一主多辅策略
- 新增 §9 JSDoc 注释规范、§10 Review Checklist
- 新增 api-surface 脚本和 api-review skill
- SPRINT 模板更新：Definition of Done 新增 DEV-013 合规检查和文档同步检查
- `IdGenerator.generateCounterValue()` 底层改用 `@cmtx/core` 的纯函数
- VS Code `container.ts` 移除 `registerCounterService`（从未被调用）
- CLI `publish.ts` 改用内联 in-memory 计数器替代 `CounterService`
- 检查 `LuhnAlgorithm` 命名符合规范
- WORKSPACE 清理：CONTRIBUTING.md、DEV-001.md 去重，删除 `.kilo/rules/rule_develop.md`

## [0.4.0-alpha.4] - 2026-05-17

### Changed

- **FrontmatterValue 类型扩展**: 支持 `string | number | boolean | null | FrontmatterValue[]`，对齐 js-yaml safe schema 实际输出
- **Frontmatter 处理改进**: `normalizeFrontmatterValues` 不再静默丢弃 number/boolean 类型
- **序列化器替换**: `generateFrontmatterYaml` 替换为 `js-yaml.dump`，删除约 40 行自定义序列化器代码
- **API 签名更新**: `upsertFrontmatterFields` 签名更新为 `Record<string, FrontmatterValue>`
- **新增排序函数**: `sortByOrder()` 支持按 `sidebar_order` + title 对文档条目排序

### Removed

- **图片相关类型**: 移除 `ImageElement`、`WidthDirection`、`DocumentMetadata`、`MetadataExtractOptions` 类型，统一使用 `ParsedImage`
- **函数重命名**: `filterImagesInText` → `filterImages`、`replaceImagesInText` → `replaceImages`、`parseFrontmatter` → `splitFrontmatter`
- **移除的函数**: `parseImageElements`、`parseImagesMdSingleline`、`parseImagesHtmlSingleline`、`detectImageWidth`、`resizeImageWidth`、`detectCurrentWidth`、`calculateTargetWidth`、`extractMetadata`、`extractTitleFromMarkdown`、`replaceAltVariables`、`convertMarkdownImageToHtmlWithWidth`
- **监控模块**: 整个 `monitoring.ts` 模块（`PerformanceMonitor`、`MetricsCollector` 等）
- **内部函数内部化**: `normalizePath`、`isValidUrl`、`isWebSource`、`updateImageAttribute`

### Added

- **图片尺寸设置**: `setImageDimensions(html, attrs?)` 设置 HTML img 标签的 width/height 属性（从 rule-engine 下沉）
- **Frontmatter 提取**: `extractFrontmatter(md)` 纯文本提取 frontmatter 内容
- **Luhn 算法**: `LuhnAlgorithm` 类实现 Luhn 校验码算法
- **计数器值生成**: `generateCounterValue(value, config?)` 格式化数字为指定长度和进制的字符串
- **图片引用更新**: `updateImageRefs` 替代 `replaceImages`，更准确表达语义
- **HTML 图片转换**: `toHtmlImage` 替代 `convertMarkdownImageToHtml`

---

### Changed

- **FrontmatterValue Type Expansion**: Now supports `string | number | boolean | null | FrontmatterValue[]`, aligning with js-yaml safe schema output
- **Frontmatter Processing**: `normalizeFrontmatterValues` no longer silently drops number/boolean types
- **Serializer Replacement**: `generateFrontmatterYaml` replaced with `js-yaml.dump`, removing ~40 lines of custom serializer code
- **API Signature Update**: `upsertFrontmatterFields` signature updated to `Record<string, FrontmatterValue>`
- **New Sorting Function**: `sortByOrder()` supports sorting document entries by `sidebar_order` + title

### Removed

- **Image Types**: Removed `ImageElement`, `WidthDirection`, `DocumentMetadata`, `MetadataExtractOptions` types, unified to use `ParsedImage`
- **Function Renames**: `filterImagesInText` → `filterImages`, `replaceImagesInText` → `replaceImages`, `parseFrontmatter` → `splitFrontmatter`
- **Removed Functions**: `parseImageElements`, `parseImagesMdSingleline`, `parseImagesHtmlSingleline`, `detectImageWidth`, `resizeImageWidth`, `detectCurrentWidth`, `calculateTargetWidth`, `extractMetadata`, `extractTitleFromMarkdown`, `replaceAltVariables`, `convertMarkdownImageToHtmlWithWidth`
- **Monitoring Module**: Entire `monitoring.ts` module (`PerformanceMonitor`, `MetricsCollector`, etc.)
- **Internal Functions**: `normalizePath`, `isValidUrl`, `isWebSource`, `updateImageAttribute` made internal

### Added

- **Image Dimensions**: `setImageDimensions(html, attrs?)` for setting HTML img width/height attributes (moved from rule-engine)
- **Frontmatter Extraction**: `extractFrontmatter(md)` for pure text frontmatter extraction
- **Luhn Algorithm**: `LuhnAlgorithm` class implementing Luhn checksum algorithm
- **Counter Value Generation**: `generateCounterValue(value, config?)` for formatting numbers to specified length and radix
- **Image Reference Update**: `updateImageRefs` replaces `replaceImages` with more accurate semantics
- **HTML Image Conversion**: `toHtmlImage` replaces `convertMarkdownImageToHtml`

## [0.4.0-alpha.3] - 2026-05-06

- 移除 pnpm catalog 依赖声明，改用直接版本号

## [0.4.0-alpha.2] - 2026-05-05

### Removed

- `DeletionStrategy`、`DeleteFileOptions`、`DeleteFileResult` 类型导出（迁移至 `@cmtx/asset`）
- `FileReplaceResult`、`DirectoryReplaceResult` 类型导出（迁移至 `@cmtx/asset`）
- `services/` 目录（CoreService、Service 接口迁移至 `@cmtx/asset`）

---

### Removed

- Exported types `DeletionStrategy`, `DeleteFileOptions`, `DeleteFileResult` (moved to `@cmtx/asset`)
- Exported types `FileReplaceResult`, `DirectoryReplaceResult` (moved to `@cmtx/asset`)
- `services/` directory (`CoreService`, `Service` interface moved to `@cmtx/asset`)

## [0.3.1-alpha.1] - 2026-04-30

### Added

- **resize 模块**: 新增图片尺寸调整模块 (`resize.ts`)，包含以下导出：
  - `ImageElement` / `WidthDirection` — 类型定义
  - `parseImageElements` — 解析文本中的图片元素
  - `detectImageWidth` — 检测 HTML 图片宽度
  - `detectCurrentWidth` — 检测当前图片宽度
  - `calculateTargetWidth` — 计算目标宽度（支持 `"in"` / `"out"` 方向）
  - `resizeImageWidth` — 调整 HTML 图片宽度
  - `convertMarkdownImageToHtml` — Markdown 图片转 HTML
  - `convertMarkdownImageToHtmlWithWidth` — 转换并设置目标宽度
- `extractFrontmatterField`: 新增从 Markdown 文本中提取指定 Frontmatter 字段值的函数

### Changed

- **Logger**: 重构 Logger 模块，统一日志接口
  - `filterImagesInText` / `replaceImagesInText` 参数类型从 `LoggerCallback` 变更为 `Logger` 接口（**BREAKING**）
  - 使用 `dummyLogger` / `consoleLogger` 替代旧日志实现

### Removed

- **delete.ts 模块**: 移除整个删除模块（`deleteLocalImage`、`deleteLocalImageSafely`、`validatePathWithinRoot`）— 删除逻辑已移至 `@cmtx/asset` 层
- **目录级筛选函数**: 移除 `filterImagesFromFile`、`filterImagesFromDirectory` — 目录级操作已移至上层包
- **目录级替换函数**: 移除 `replaceImagesInFile`、`replaceImagesInDirectory` — 目录级操作已移至上层包
- **旧日志类型**: 移除 `LoggerCallback` 类型、`initLogger`、`getLogger`、`CmtxLogger` — 改用 `Logger` 接口和 `dummyLogger` / `consoleLogger`
- 移除废弃的示例脚本

---

### Added

- **resize module**: New image resizing module (`resize.ts`) with exports:
  - `ImageElement` / `WidthDirection` — type definitions
  - `parseImageElements` — parse image elements from text
  - `detectImageWidth` — detect HTML image width
  - `detectCurrentWidth` — detect current image width from elements
  - `calculateTargetWidth` — calculate target width (supports `"in"` / `"out"` direction)
  - `resizeImageWidth` — resize HTML image width
  - `convertMarkdownImageToHtml` — convert Markdown image to HTML tag
  - `convertMarkdownImageToHtmlWithWidth` — convert and set target width
- `extractFrontmatterField`: New function to extract a specific Frontmatter field value from Markdown text

### Changed

- **Logger**: Logger module refactored to unified interface
  - `filterImagesInText` / `replaceImagesInText` parameter type changed from `LoggerCallback` to `Logger` interface (**BREAKING**)
  - Replaced legacy logging with `dummyLogger` / `consoleLogger`

### Removed

- **delete.ts module**: Removed entire deletion module (`deleteLocalImage`, `deleteLocalImageSafely`, `validatePathWithinRoot`) — deletion logic moved to `@cmtx/asset` layer
- **Directory-level filtering**: Removed `filterImagesFromFile`, `filterImagesFromDirectory` — directory-level operations moved to upper-layer packages
- **Directory-level replacement**: Removed `replaceImagesInFile`, `replaceImagesInDirectory` — directory-level operations moved to upper-layer packages
- **Legacy logging types**: Removed `LoggerCallback` type, `initLogger`, `getLogger`, `CmtxLogger` — replaced by `Logger` interface with `dummyLogger` / `consoleLogger`
- Removed deprecated example scripts

## 0.3.0 - 2026-04-03

### Added

- **元数据处理模块** - 新增 9 个核心函数支持 Markdown 文档的元数据管理：

  - `extractMetadata(filePath, options?)` - 从文件提取元数据（Frontmatter/标题/文件名优先级）
  - `extractSectionHeadings(markdown, options?)` - 按等级范围提取标题
  - `convertHeadingToFrontmatter(markdown, options?)` - 将标题转换为 YAML Frontmatter
  - `upsertFrontmatterFields(markdown, fields, options?)` - 更新/添加 Frontmatter 字段，支持 `createIfMissing` 选项
  - `removeFrontmatter(markdown)` - 移除 Frontmatter
  - `deleteFrontmatterFields(markdown, fieldKeys)` - 删除指定 Frontmatter 字段
  - `extractTitleFromMarkdown(markdown)` - 从 Markdown 提取标题
  - `parseYamlFrontmatter(content)` - 轻量级 YAML Frontmatter 解析
  - `generateFrontmatterYaml(obj)` - 生成 YAML Frontmatter 字符串

- **类型定义增强** - 新增多个类型定义支持元数据操作：
  - `SectionHeading` - 标题对象类型
  - `UpsertFrontmatterOptions` - Frontmatter 更新选项
  - `FrontmatterUpdateResult` - 更新结果追踪（added/updated/unchanged/markdown）

### Technical Details

- YAML Frontmatter 解析支持：
  - 单行数组格式：`[item1, item2]`
  - 多行数组格式：`- item`
  - 所有基础类型：string/boolean/number/null
- 文档元数据 Title 优先级：
  1. Frontmatter YAML 字段
  2. Heading（按 `headingLevel` 提取）
  3. Filename（去扩展名）

---

### Added

- **Metadata Processing Module** - 9 new core functions for Markdown document metadata management:

  - `extractMetadata(filePath, options?)` - Extract metadata from files (Frontmatter/heading/filename priority)
  - `extractSectionHeadings(markdown, options?)` - Extract headings by level range
  - `convertHeadingToFrontmatter(markdown, options?)` - Convert headings to YAML Frontmatter
  - `upsertFrontmatterFields(markdown, fields, options?)` - Update/add Frontmatter fields, supports `createIfMissing` option
  - `removeFrontmatter(markdown)` - Remove Frontmatter
  - `deleteFrontmatterFields(markdown, fieldKeys)` - Delete specified Frontmatter fields
  - `extractTitleFromMarkdown(markdown)` - Extract title from Markdown
  - `parseYamlFrontmatter(content)` - Lightweight YAML Frontmatter parser
  - `generateFrontmatterYaml(obj)` - Generate YAML Frontmatter string

- **Enhanced Type Definitions** - New types for metadata operations:
  - `SectionHeading` - Heading object type
  - `UpsertFrontmatterOptions` - Frontmatter update options
  - `FrontmatterUpdateResult` - Update result tracking (added/updated/unchanged/markdown)

### Technical Details

- YAML Frontmatter parsing support:
  - Single-line array format: `[item1, item2]`
  - Multi-line array format: `- item`
  - All primitive types: string/boolean/number/null
- Document metadata title priority:
  1. Frontmatter YAML field
  2. Heading (extracted by `headingLevel`)
  3. Filename (without extension)

## 0.2.0 - 2026-02-05

### ⚠️ BREAKING CHANGES

- **图片筛选 API 重构**：筛选参数从 `{ webHosts?, localPrefixes? }` 改为 `{ mode, value }`（支持 sourceType/hostname/absolutePath/regex 四种模式）
- **类型定义重构**：`ExtractOptions` 和 `ScanDirectoryOptions` 已重构，参数结构发生变化
- **位置信息移除**：不再提供精确的位置信息（行号、列号等）
- **返回类型简化**：`DirectoryScanResult` 等复合类型已简化

### Major Refactor

- **核心架构优化**：采用正则统一架构，专注于基础原子操作
  - 保持纯正则表达式解析，不依赖复杂 AST
  - 显著减少运行时依赖数量
  - 不提供精确的位置信息，专注于核心功能

### Added

- **模块化重构**：

  - 新增 `filter.ts` 模块，主要负责图片筛选功能
  - 新增 `replace.ts` 模块，主要负责图片替换功能
  - 新增 `delete.ts` 模块，主要负责图片删除功能
  - 新增 `parser.ts` 模块，主要负责图片解析功能
  - 新增 `constants/regex.ts` 模块，统一管理正则表达式

- **增强的筛选功能**：

  - 重构并增强目录批量扫描功能 (`filterImagesFromDirectory`)
  - 支持四种筛选模式：`sourceType`、`hostname`、`absolutePath`、`regex`
  - 新增快速内容检查机制，提升性能
  - 新增 `DirFilterOptions` 类型，支持自定义 glob 模式匹配

- **改进的替换功能**：

  - 支持多字段模式：通过 src 或 raw 识别图片，同时替换多个字段
  - 新增目录级别图片替换功能 (`replaceImagesInDirectory`)
  - 增强文件验证机制，避免处理过大或非文本文件
  - 支持文件模式匹配和忽略规则

- **强化的删除功能**：

  - 新增 `deleteLocalImage` 函数，支持多种删除策略
  - 新增 `deleteLocalImageSafely` 函数，带使用检查的安全删除
  - 新增 `withRetry` 通用重试机制，支持指数退避和降级策略
  - 支持三种删除策略：trash（回收站）、move（移动）、hard-delete（永久删除）
  - 新增 `validatePathWithinRoot` 函数，防止路径遍历攻击

- **错误处理增强**：
  - 新增 `ErrorCode` 枚举，支持结构化错误代码
  - 新增 `CoreError` 类，提供结构化的错误对象
  - 统一错误处理和日志支持

### Changed

- **API 重构**：

  - 重构图片筛选 API（参数格式改变，详见 BREAKING CHANGES 部分）
  - 简化导出结构，移除复杂的内部模块分离
  - 统一各函数的参数结构和命名规范

- **依赖优化**：

  - 移除未使用的依赖项
  - 保留必要的运行时依赖：fast-glob, trash
  - 显著减少包体积和安装时间

- **性能优化**：

  - 采用纯正则表达式匹配，避免 AST 解析开销
  - 实现快速内容检查机制，在完整解析前进行字符串匹配
  - 实现指数退避重试机制，提升操作可靠性
  - 内置降级策略，确保操作的高可用性

- **文档增强**：
  - 为所有模块和函数添加详细的 JSDoc 文档
  - 添加模块级文档，提供完整的 API 概览
  - 为所有导出类型添加详细的使用示例
  - 规范化内部函数的注释，添加 `@internal` 标签

### Removed

- **已重构的 API 函数**：

  - `extractImagesFromDirectory()` → 重构为 `filterImagesFromDirectory()`（参数和返回类型变化）
  - 位置查询相关函数 → 功能已移除，不再提供精确位置信息

- **已删除的类型定义**：

  - `ExtractOptions`, `ScanDirectoryOptions` - 改用新参数格式（详见 BREAKING CHANGES）
  - `ImageReferenceLocation` - 不再提供位置信息
  - `DirectoryScanResult`, `DirectoryReplaceOptions` - 返回类型已简化
  - `FileReplaceOptions` - 改用新参数格式

- **代码结构清理**：
  - 删除废弃的 `src/core/` 目录结构
  - 移除已弃用的 `modifier.ts` 和 `query.ts` 相关功能
  - 删除过时的设计文档和报告文件
  - 清理所有备份文件和废弃代码

### Fixed

- 修复路径处理中的边界情况
- 优化文件读取和写入的错误处理
- 改进跨平台路径兼容性
- 修复大文件处理的内存问题

### Performance Improvements

- 解析性能提升：通过正则表达式和缓存机制
- 内存使用优化：减少不必要的对象创建
- 并发处理优化：改进目录扫描和批量操作
- 错误恢复优化：通过重试机制和降级策略

### Known Limitations

- 文件编码：默认使用 UTF-8，不支持其他编码格式
- 位置信息：不提供精确的行号、列号等位置信息
- 语法支持：仅支持标准 Markdown 和 HTML 图片语法

---

### ⚠️ BREAKING CHANGES

- **Image filtering API refactored**: Filter parameters changed from `{ webHosts?, localPrefixes? }` to `{ mode, value }` (supports sourceType/hostname/absolutePath/regex modes)
- **Type definition refactored**: `ExtractOptions` and `ScanDirectoryOptions` restructured with changed parameter signatures
- **Location info removed**: Exact position information (line numbers, column numbers, etc.) no longer provided
- **Return types simplified**: Composite types like `DirectoryScanResult` simplified

### Major Refactor

- **Core architecture optimization**: Unified regex-based architecture focusing on fundamental atomic operations
  - Pure regex parsing without complex AST dependencies
  - Significantly reduced runtime dependencies
  - No exact position info, focused on core functionality

### Added

- **Modular refactoring**:

  - New `filter.ts` module for image filtering
  - New `replace.ts` module for image replacement
  - New `delete.ts` module for image deletion
  - New `parser.ts` module for image parsing
  - New `constants/regex.ts` module for centralized regex management

- **Enhanced filtering**:

  - Refactored and enhanced directory batch scanning (`filterImagesFromDirectory`)
  - Four filter modes: `sourceType`, `hostname`, `absolutePath`, `regex`
  - Quick content check mechanism for improved performance
  - New `DirFilterOptions` type supporting custom glob pattern matching

- **Improved replacement**:

  - Multi-field mode: identify images via src or raw, replace multiple fields simultaneously
  - Directory-level image replacement (`replaceImagesInDirectory`)
  - Enhanced file validation to avoid oversized or non-text files
  - File pattern matching and ignore rule support

- **Strengthened deletion**:

  - New `deleteLocalImage` function with multiple deletion strategies
  - New `deleteLocalImageSafely` function with usage-check safe deletion
  - New `withRetry` generic retry mechanism with exponential backoff and degradation
  - Three deletion strategies: trash, move, hard-delete
  - New `validatePathWithinRoot` function to prevent path traversal attacks

- **Enhanced error handling**:
  - New `ErrorCode` enum for structured error codes
  - New `CoreError` class providing structured error objects
  - Unified error handling and logging support

### Changed

- **API refactoring**:

  - Image filtering API restructured (parameter format changed, see BREAKING CHANGES)
  - Simplified export structure, removed complex internal module separation
  - Unified parameter structures and naming conventions

- **Dependency optimization**:

  - Removed unused dependencies
  - Retained necessary runtime deps: fast-glob, trash
  - Significantly reduced package size and install time

- **Performance optimization**:

  - Pure regex matching to avoid AST parsing overhead
  - Quick content check before full parsing
  - Exponential backoff retry for reliability
  - Built-in degradation strategies for high availability

- **Documentation enhancements**:
  - Detailed JSDoc for all modules and functions
  - Module-level documentation with complete API overviews
  - Usage examples for all exported types
  - Standardized internal function comments with `@internal` tags

### Removed

- **Refactored API functions**:

  - `extractImagesFromDirectory()` → refactored to `filterImagesFromDirectory()` (parameter and return type changes)
  - Location query functions → removed, no longer provide exact position info

- **Deleted type definitions**:

  - `ExtractOptions`, `ScanDirectoryOptions` - use new parameter format (see BREAKING CHANGES)
  - `ImageReferenceLocation` - location info no longer provided
  - `DirectoryScanResult`, `DirectoryReplaceOptions` - return types simplified
  - `FileReplaceOptions` - use new parameter format

- **Code structure cleanup**:
  - Removed deprecated `src/core/` directory structure
  - Removed obsolete `modifier.ts` and `query.ts` functionality
  - Deleted outdated design docs and report files
  - Cleaned up all backup files and deprecated code

### Fixed

- Fixed edge cases in path handling
- Optimized error handling for file read and write operations
- Improved cross-platform path compatibility
- Fixed memory issues with large file processing

### Performance Improvements

- Parsing performance improved via regex and caching
- Memory usage optimized by reducing unnecessary object creation
- Concurrency processing improved for directory scanning and batch operations
- Error recovery optimized through retry and degradation strategies

### Known Limitations

- File encoding: UTF-8 only, other encodings not supported
- Location info: exact line/column positions not provided
- Syntax support: standard Markdown and HTML image syntax only

## 0.1.1 - 2026-01-22

### Fixed

- 修复 `replaceImageInFiles` 返回的 `relativePath` 计算错误（之前返回文件名，现在返回从搜索目录的相对路径）
- 修正 `replaceImageInFileInternal` 函数签名，添加 `searchDirAbsPath` 参数以正确计算相对路径

### Added

- 添加可选的 `logger` 回调支持，用于调试和错误跟踪（`LoggerCallback` 类型）
- 为所有 Options 接口添加 `logger?: LoggerCallback` 可选参数
- 在 API 层添加输入验证：空字符串检测、负数 depth 检测、特殊字符检测
- 添加 `validatePath` 和 `validateDepth` 内部验证函数

### Changed

- API 层函数现在会在参数无效时抛出明确的错误（TypeError, RangeError）
- 改进了错误消息的可读性和调试体验

---

### Fixed

- Fixed `relativePath` calculation in `replaceImageInFiles` (previously returned filename, now returns relative path from search directory)
- Fixed `replaceImageInFileInternal` function signature, added `searchDirAbsPath` parameter for correct relative path calculation

### Added

- Optional `logger` callback support for debugging and error tracking (`LoggerCallback` type)
- Added `logger?: LoggerCallback` optional parameter to all Options interfaces
- Input validation at API layer: empty string detection, negative depth detection, special character detection
- Added `validatePath` and `validateDepth` internal validation functions

### Changed

- API layer functions now throw explicit errors on invalid parameters (TypeError, RangeError)
- Improved error message readability and debugging experience

## 0.1.0 - 2026-01-26

### 初始发布

#### 核心功能

- **Markdown 图片解析器**：支持内联、引用式和 HTML 图片语法

  - 使用 remark AST 解析 Markdown
  - 使用 rehype AST 解析 HTML 片段
  - 支持多行 HTML img 标签
  - 支持引用式图片 `![alt][ref]` 和定义 `[ref]: url`
  - 内置 LRU 缓存提升性能

- **图片筛选系统**：从文本、文件和目录中筛选图片

  - `filterImagesInText`：从纯文本筛选图片
  - `filterImagesFromFile`：从单个文件筛选图片
  - `filterImagesFromDirectory`：从目录批量筛选图片
  - 支持四种筛选模式：sourceType、hostname、absolutePath、regex

- **图片替换系统**：两层 API（文本层、文件层）

  - `replaceImagesInText`：在纯文本中替换图片
  - `replaceImagesInFile`：在文件中替换图片
  - 支持 src 和 alt 替换
  - 支持引用定义自动更新
  - 使用 magic-string 进行高效字符串操作

- **工具函数**：类型守卫和路径处理

  - `isWebImage`、`isLocalImage`：类型守卫函数
  - `isLocalImageWithAbsPath`、`isLocalImageRelative`：细粒度类型守卫
  - `hasAbsLocalPath`：检查图片是否有绝对路径
  - `normalizePath`：跨平台路径规范化
  - `isWebSource`：判断是否为 Web 链接

- **删除功能**：安全的图片文件删除
  - `deleteLocalImage`：删除本地图片文件
  - `validatePathWithinRoot`：验证路径安全性
  - `deleteLocalImageSafely`：结合验证和使用检查的安全删除

#### 类型系统

- **核心类型**：

  - `ParsedImage`：解析后的图片数据
  - `ImageMatch`：匹配到的图片（联合类型）
  - `WebImageMatch`、`LocalImageMatch`：具体图片类型
  - `LocalImageMatchRelative`、`LocalImageMatchWithAbsPath`：本地图片细分类型

- **筛选类型**：

  - `ImageFilterOptions`：图片筛选选项
  - `ImageFilterMode`：筛选模式枚举
  - `ImageFilterValue`：筛选值类型
  - `DirFilterOptions`：目录筛选选项

- **替换类型**：

  - `ReplaceParams`：替换参数
  - `ReplaceTextOptions`：文本层替换选项
  - `TextReplaceResult`：文本层替换结果
  - `FileReplaceResult`：文件层替换结果
  - `CoreReplacementDetail`：替换详情

- **其他类型**：
  - `LoggerCallback`：日志回调函数
  - `LogLevel`：日志级别枚举
  - `ImageSourceType`：图片来源类型

#### 技术特性

- **ESM / TypeScript**：使用 ES 模块和 TypeScript
- **零运行时依赖**：仅使用开发依赖
- **完整的类型定义**：所有 API 都有完整的类型支持
- **LSP 标准位置**：行号 1-based，列号 0-based
- **跨平台兼容**：统一路径处理，支持 Windows 和 Linux
- **TypeDoc 文档**：自动生成 API 文档至 `docs/api/`

#### 测试覆盖

- 149 个单元测试，覆盖所有核心功能
- 测试文件：
  - `utils.test.ts`：工具函数测试（47 个测试）
  - `replacer.test.ts`：替换功能测试（9 个测试）
  - `replacer-advanced.test.ts`：高级替换功能测试（8 个测试）
  - `delete.test.ts`：删除功能测试（24 个测试）
  - `parser.test.ts`：解析器测试（33 个测试）
  - `filter.test.ts`：筛选功能测试（28 个测试）

---

### Initial Release

#### Core Features

- **Markdown Image Parser**: Supports inline, reference-style, and HTML image syntax

  - Uses remark AST for Markdown parsing
  - Uses rehype AST for HTML fragment parsing
  - Supports multi-line HTML img tags
  - Supports reference-style images `![alt][ref]` and definitions `[ref]: url`
  - Built-in LRU cache for performance

- **Image Filtering System**: Filter images from text, files, and directories

  - `filterImagesInText`: Filter images from plain text
  - `filterImagesFromFile`: Filter images from a single file
  - `filterImagesFromDirectory`: Batch filter images from a directory
  - Four filter modes: sourceType, hostname, absolutePath, regex

- **Image Replacement System**: Two-layer API (text layer, file layer)

  - `replaceImagesInText`: Replace images in plain text
  - `replaceImagesInFile`: Replace images in a file
  - Supports src and alt replacement
  - Automatic reference definition updates
  - Uses magic-string for efficient string operations

- **Utility Functions**: Type guards and path handling

  - `isWebImage`, `isLocalImage`: Type guard functions
  - `isLocalImageWithAbsPath`, `isLocalImageRelative`: Granular type guards
  - `hasAbsLocalPath`: Check if image has absolute path
  - `normalizePath`: Cross-platform path normalization
  - `isWebSource`: Determine if source is a web link

- **Deletion Features**: Safe image file deletion
  - `deleteLocalImage`: Delete local image files
  - `validatePathWithinRoot`: Validate path security
  - `deleteLocalImageSafely`: Safe deletion with validation and usage checks

#### Type System

- **Core Types**:

  - `ParsedImage`: Parsed image data
  - `ImageMatch`: Matched image (union type)
  - `WebImageMatch`, `LocalImageMatch`: Specific image types
  - `LocalImageMatchRelative`, `LocalImageMatchWithAbsPath`: Local image subtypes

- **Filter Types**:

  - `ImageFilterOptions`: Image filter options
  - `ImageFilterMode`: Filter mode enum
  - `ImageFilterValue`: Filter value type
  - `DirFilterOptions`: Directory filter options

- **Replacement Types**:

  - `ReplaceParams`: Replacement parameters
  - `ReplaceTextOptions`: Text-layer replacement options
  - `TextReplaceResult`: Text-layer replacement result
  - `FileReplaceResult`: File-layer replacement result
  - `CoreReplacementDetail`: Replacement details

- **Other Types**:
  - `LoggerCallback`: Logger callback function
  - `LogLevel`: Log level enum
  - `ImageSourceType`: Image source type

#### Technical Features

- **ESM / TypeScript**: ES modules and TypeScript
- **Zero runtime dependencies**: Dev dependencies only
- **Complete type definitions**: Full type support for all APIs
- **LSP standard positions**: 1-based lines, 0-based columns
- **Cross-platform**: Unified path handling, supports Windows and Linux
- **TypeDoc documentation**: Auto-generated API docs at `docs/api/`

#### Test Coverage

- 149 unit tests covering all core functionality
- Test files:
  - `utils.test.ts`: Utility function tests (47 tests)
  - `replacer.test.ts`: Replacement tests (9 tests)
  - `replacer-advanced.test.ts`: Advanced replacement tests (8 tests)
  - `delete.test.ts`: Deletion tests (24 tests)
  - `parser.test.ts`: Parser tests (33 tests)
  - `filter.test.ts`: Filter tests (28 tests)
