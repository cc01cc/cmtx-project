---
title: DEV-004 - 应用层功能对比
category: dev-guide
sidebar_order: 4
lang: zh-Hans
---

# DEV-004: 应用层功能对比（CLI / VS Code / MCP Server）

> **动态文档**：本文档随各应用层功能的迭代持续更新。
> 新增/修改应用层功能时，应同步检查并更新本文档。

## 1. 功能矩阵总览

### 1.1. 图片管理

| 功能 | CLI | VS Code | MCP Server | 共享库包 |
|------|:---:|:-------:|:----------:|----------|
| 上传图片 | `image upload` | `Upload selected` / explorer 右键上传 | `upload.preview` / `upload.run` / `file.upload` | `@cmtx/asset` |
| 下载远程图片 | `image download` | `explorer.downloadImages` | `file.download` | `@cmtx/asset/download` |
| 删除图片 | `image delete` | `Delete image...` | `delete.image` / `file.delete` | `@cmtx/asset` |
| 清理未引用图片 | `image cleanup` | `explorer.cleanupDirectory` | `cleanup.images` | `@cmtx/asset` |
| 复制远程图片 | `image copy` | 无 | 无（`transfer.preview` 预览转移） | `@cmtx/asset/transfer` |
| 移动远程图片 | `image move` | 无 | 无 | `@cmtx/asset/transfer` |
| 分析远程图片 | 无 | 无 | `transfer.analyze` / `transfer.preview` | `@cmtx/asset/transfer` |
| 扫描本地图片 | `analyze images` | 分析并报告 | `scan.analyze` / `scan.fileRefs` | `@cmtx/asset/file` |
| 检测链接可访问性 | `analyze links` / `analyze check-url` | 无 | 无 | `@cmtx/asset` (link-check) |
| 调整图片尺寸 | `image resize` | `Set/Zoom In/Zoom Out` / `rule.resize-image` | 无 | `@cmtx/rule-engine` |
| 压缩图片 | `image compress` | 无 | 无 | `@cmtx/asset/compress` |
| 生成预签名 URL | `image presign` | 预览自动生成 + Toggle + Cache | 无 | `@cmtx/storage` |
| 查找图片引用 | 无 | `Find references` | `find.filesReferencingImage` / `find.referenceDetails` | `@cmtx/core` |

### 1.2. 文档发布与格式处理

| 功能 | CLI | VS Code | MCP Server | 共享库包 |
|------|:---:|:-------:|:----------:|----------|
| 文档处理（发布/平台适配/等） | `publish` | `Apply preset` | 无 | `@cmtx/rule-engine` |
| Markdown <-> HTML | `format` | `Convert to HTML` | 无 | `@cmtx/rule-engine` |
| 打包自洽 zip | `pack` / `bundle pack` | 无 | 无 | `@cmtx/asset/pack` |
| 解包 zip | `unpack` | 无 | 无 | `@cmtx/asset/pack` |
| 上传 Bundle 到 OSS | `bundle upload` | 无 | 无 | `@cmtx/storage` |
| 上传任意文件 | `file upload` | 无 | `file.upload` | `@cmtx/storage` |

### 1.3. 配置管理

| 功能 | CLI | VS Code | MCP Server | 共享库包 |
|------|:---:|:-------:|:----------:|----------|
| 配置管理 | `config` (show) | 向导/刷新/重载 | 环境变量 / 工具参数 | `@cmtx/asset/config` |
| 生成初始配置 | `config init` | `Create configuration...` | 无（环境变量/工具参数） | `@cmtx/asset/config` |

### 1.4. Frontmatter 与文档元数据

| 功能 | CLI | VS Code | MCP Server | 共享库包 |
|------|:---:|:-------:|:----------:|----------|
| 章节编号管理 | `section-numbers add/remove` | `Add/Remove section numbers` / Rule | 无 | `@cmtx/rule-engine` |
| 元数据管理 | 无 | 多项命令 / Rule | 无 | `@cmtx/rule-engine` |
| 标题级别提升 | 无 | Rule `promote-headings` | 无 | `@cmtx/rule-engine` |

## 2. CLI 命令列表

| 命令 | 描述 | 库包依赖 | 独立实现 |
|------|------|----------|----------|
| `analyze images <searchDir>` | 扫描并分析 Markdown 文件中的图片 | `@cmtx/asset/file` | formatter |
| `analyze links <filePath>` | 检测文件中的链接可访问性 | `@cmtx/asset` | formatter |
| `image upload <filePath>` | 上传图片到对象存储并替换引用 | `@cmtx/storage`, `@cmtx/rule-engine` | formatter, logger |
| `image download <file>` | 下载 Markdown 中的远程图片 | `@cmtx/asset/download` | formatter |
| `image copy <file>` | 复制远程图片到目标存储 | `@cmtx/asset/transfer`, `@cmtx/storage` | formatter, logger |
| `image move <file>` | 移动远程图片（默认删除源文件） | `@cmtx/asset/transfer` (复用 copy) | formatter |
| `image compress <path>` | 压缩图片文件（JPEG/PNG/WebP/AVIF） | `@cmtx/asset/compress` | formatter, logger |
| `image resize <file>` | 调整 Markdown 中图片尺寸（支持 OSS/COS 服务端缩放） | `@cmtx/rule-engine` | formatter, logger |
| `image presign [input]` | 生成预签名 URL | `@cmtx/storage` | formatter, logger |
| `image cleanup [searchDir]` | 清理未引用图片 | `@cmtx/asset` | formatter |
| `image delete <imagePath..>` | 安全删除图片（引用检查 + 批量） | `@cmtx/asset` | formatter |
| `pack <input>` | 打包 Markdown 自洽 zip | `@cmtx/asset/pack` | formatter |
| `unpack <input>` | 解包 zip 到目录 | `@cmtx/asset/pack` | formatter |
| `bundle pack <input>` | 打包 article.zip（含 manifest） | `@cmtx/asset/pack` | formatter |
| `bundle upload <input>` | 上传 bundle zip 到 OSS，输出 locator key | `@cmtx/storage` | formatter |
| `file upload <filePath>` | 上传任意文件 | `@cmtx/storage` | formatter |
| `config <action>` | 配置管理 (init/show) | `@cmtx/asset/config` | formatter |
| `publish <input>` | 文档处理（发布/平台适配等） | `@cmtx/rule-engine` | formatter, logger |
| `format <file>` | Markdown <-> HTML 格式转换 | `@cmtx/rule-engine` | formatter |
| `section-numbers add/remove <file>` | 添加/移除章节编号 | `@cmtx/rule-engine` | formatter |

## 3. VS Code 命令列表

### 3.1. 常规命令

| 命令 ID | 标题 | 描述 |
|---------|------|------|
| `cmtx.image.upload` | Upload selected images | 上传选中文字中的图片 |
| `cmtx.image.formatToHtml` | Convert images to HTML format | Markdown 转 HTML |
| `cmtx.image.setWidth` | Set image width... | 设置图片宽度 |
| `cmtx.image.zoomIn` | Increase image size (zoom in) | 图片放大 (Ctrl+Up) |
| `cmtx.image.zoomOut` | Decrease image size (zoom out) | 图片缩小 (Ctrl+Down) |
| `cmtx.applyPreset` | Apply preset... | 应用平台适配预设 |
| `cmtx.configInit` | Create configuration... | 创建配置向导 |
| `cmtx.updateConfigSchema` | Update configuration schema | 更新配置 schema |
| `cmtx.clearPresignedCache` | Clear presigned URL cache | 清除预签名 URL 缓存 |
| `cmtx.togglePresignedUrls` | Toggle presigned URLs | 开关预签名 URL |
| `cmtx.image.delete` | Delete image... | 删除图片 |
| `cmtx.refreshConfig` | Refresh configuration (reload window to apply) | 刷新配置 |
| `cmtx.reloadWindow` | Reload window to apply config changes | 重载窗口 |
| `cmtx.addSectionNumbers` | Add/Update section numbers | 添加/更新章节编号 |
| `cmtx.removeSectionNumbers` | Remove section numbers | 移除章节编号 |

### 3.2. 资源管理器右键命令

| 命令 ID | 标题 | 描述 |
|---------|------|------|
| `cmtx.explorer.uploadFile` | Upload images in current file | 上传当前文件中的图片 |
| `cmtx.explorer.uploadDirectory` | Upload images in directory | 上传目录中的图片 |
| `cmtx.explorer.cleanupDirectory` | Delete unused images in directory | 删除目录中未使用的图片 |
| `cmtx.explorer.downloadImages` | Download images in file | 下载文件中的远程图片 |

### 3.3. Rule 模式命令（15 个，与 manifest 一致）

| 命令 ID | 标题 | 描述 |
|---------|------|------|
| `cmtx.rule.upload-images` | Upload images | Rule 模式上传图片 |
| `cmtx.rule.frontmatter-id` | Generate frontmatter ID | Rule 模式生成 ID |
| `cmtx.rule.frontmatter-slug` | Generate frontmatter slug | Rule 模式生成 slug（支持 transform/extract/ai） |
| `cmtx.rule.frontmatter-title` | Convert title to frontmatter | Rule 模式标题转 frontmatter |
| `cmtx.rule.strip-frontmatter` | Strip frontmatter | Rule 模式移除 frontmatter |
| `cmtx.rule.promote-headings` | Promote headings | Rule 模式标题提升 |
| `cmtx.rule.add-section-numbers` | Add section numbers | Rule 模式添加章节编号 |
| `cmtx.rule.remove-section-numbers` | Remove section numbers | Rule 模式移除章节编号 |
| `cmtx.rule.convert-images` | Convert images to HTML | Rule 模式图片转 HTML |
| `cmtx.rule.frontmatter-date` | Add frontmatter date | Rule 模式添加日期 |
| `cmtx.rule.frontmatter-updated` | Add frontmatter updated date | Rule 模式添加更新日期 |
| `cmtx.rule.download-images` | Download remote images | Rule 模式下载远程图片 |
| `cmtx.rule.delete-image` | Delete image | Rule 模式删除图片 |
| `cmtx.rule.resize-image` | Resize image | Rule 模式调整尺寸 |
| `cmtx.rule.transfer-images` | Transfer images | Rule 模式跨存储转移图片（复制/移动） |

## 4. MCP Server 工具列表（14 个，与 `server.ts` 注册表一致）

### 4.1. 扫描与分析

| 工具 | 描述 |
|------|------|
| `scan.analyze` | 扫描本地图片及引用 |
| `scan.fileRefs` | 扫描 Markdown 中的全部文件引用 |

### 4.2. 文件操作

| 工具 | 描述 |
|------|------|
| `file.upload` | 上传本地文件引用到云存储 |
| `file.download` | 下载远程文件引用到本地 |
| `file.delete` | 删除文件（引用检查） |

### 4.3. 上传工作流

| 工具 | 描述 |
|------|------|
| `upload.preview` | 预览上传变更（dry-run） |
| `upload.run` | 执行上传并替换引用 |

### 4.4. 转移工作流

| 工具 | 描述 |
|------|------|
| `transfer.analyze` | 分析远程图片转移 |
| `transfer.preview` | 预览转移变更 |
| `transfer.execute` | 执行远程图片转移 |

### 4.5. 引用查找

| 工具 | 描述 |
|------|------|
| `find.filesReferencingImage` | 列出引用某图片的文件 |
| `find.referenceDetails` | 获取引用详情（行/列位置） |

### 4.6. 删除与清理

| 工具 | 描述 |
|------|------|
| `delete.image` | 删除图片（引用检查，`force=true` 跳过检查） |
| `cleanup.images` | 清理目录下未引用的图片 |

## 5. 云存储支持对比

| 云存储 | CLI | VS Code | MCP Server |
|--------|:---:|:-------:|:----------:|
| 阿里云 OSS | `image upload`/`copy`/`move`/`presign`/`bundle upload`/`file upload` | `upload`/`download`/`delete` | `upload.run`/`transfer.execute`/`file.upload` |
| 腾讯云 COS | `image upload`/`copy`/`move`/`presign`/`bundle upload`/`file upload` | `upload`/`download`/`delete` | `upload.run`/`transfer.execute`/`file.upload` |

## 6. 交互方式对比

| 维度 | CLI | VS Code | MCP Server |
|------|-----|---------|------------|
| 操作方式 | 命令行批量操作 | 命令面板/快捷键/右键/状态栏/Code Action | AI Agent 调用工具 |
| 适用场景 | CI/CD、脚本自动化、批量处理 | 实时编辑、交互式操作、即时预览 | AI Agent 驱动的工作流 |
| 规则模式 | 无 | 15 个 Rule 命令 + Preset 执行 | 无 |
| Markdown 预览 | 无 | 集成预览 + 预签名 URL + Toggle 开关 | 无 |
| 凭证传递 | 配置文件/环境变量 | 配置文件 + Settings | 工具参数/环境变量 |

## 7. 已实现的对齐

| 功能 | 对齐内容 | 关联 PLAN | 完成时间 |
|------|----------|-----------|----------|
| 预签名 URL | VS Code 新增 Toggle 开关和 Cache 清理命令 | PLAN-002 | 2026-05-01 |
| URL 存在性检测 | `@cmtx/asset` 新增 URL 存在性检测 API | PLAN-003 | 2026-05-01 |
| 文本 URL 检测 | 从文本提取 URL 并检测存在性 | PLAN-004 | 2026-05-02 |
| 链接可访问性 CLI | CLI 新增 `analyze links` 命令 + `analyze` 命令组 | SPRINT-020 | 2026-05-19 |
| CHANGELOG 工作流 | 双轨 CHANGELOG 流程落地 | PLAN-005 | 2026-05-02 |
| 凭证工厂 | CLI upload/presign/copy 统一使用 `@cmtx/storage.createCredentials` | PLAN-009 | 2026-05-01 |
| Rule 引擎上下文 | CLI/VS Code 统一使用 `@cmtx/rule-engine` 上下文工厂 | PLAN-010 | 2026-05-02 |
| CLI 精简 | ConfigLoader 直接使用 `@cmtx/asset/config` | PLAN-011 | 2026-05-02 |
| presign URL 解析 | CLI presign 使用 `new URL()` 简化解析逻辑 | PLAN-012 | 2026-05-02 |
| 用户文档拆分 | 应用层用户文档拆分重组 | PLAN-013 | 2026-05-02 |
| 图片压缩 | CLI 新增 `compress` 命令 + `compress-image` rule + 上传自动压缩 | PLAN-077 | 2026-06-28 |
| 图片尺寸 CLI | CLI 新增 `resize` 命令，暴露 `resize-image` rule 完整配置 | PLAN-077 | 2026-06-28 |

## 8. 待对齐功能

### 8.1. CLI 应补充的功能（从 VS Code 迁移）

| 优先级 | 功能 | 建议 |
|--------|------|------|
| ~~P2~~ | ~~独立删除图片~~ | ~~添加 `delete` 命令~~ [OK] `image delete`（`--strategy`/`--force`/`--remove-references`） |
| ~~P2~~ | ~~图片尺寸调整~~ | ~~添加 `resize` 命令，支持 width/height 参数~~ [OK] PLAN-077 |
| ~~P2~~ | ~~图片压缩~~ | ~~添加 `compress` 命令~~ [OK] PLAN-077 |
| ~~P3~~ | ~~章节编号~~ | ~~添加 `section-numbers` 命令（add/remove）~~ [OK] |
| ~~P3~~ | ~~链接可访问性检测~~ | ~~添加 `analyze links` 命令~~ [OK] |
| P3 | Frontmatter 管理 | 添加 `frontmatter` 子命令（generate-id/convert-title/add-date） |
| P3 | 查找引用 | 添加 `find-refs` 命令，查找图片的所有引用位置 |

### 8.2. VS Code 应补充的功能（从 CLI 迁移）

| 优先级 | 功能 | 建议 |
|--------|------|------|
| P1 | 复制/迁移远程图片 | 添加 `Copy remote images` / `Move remote images` 命令 |
| P2 | 双向格式转换 | 支持 HTML -> Markdown 反向转换 |
| P2 | 批量平台适配 | 支持目录批量处理（类似 CLI 的 `--out-dir`） |
| P3 | 下载高级选项 | 支持域名过滤、并发控制、命名模板 |

### 8.3. MCP Server 独有功能

| 功能 | 说明 | 建议对齐 |
|------|------|----------|
| `transfer.analyze` / `transfer.preview` | 远程图片转移分析与预览 | CLI 可补充 transfer 分析能力 |
| `find.referenceDetails` | 获取引用的精确行/列位置 | CLI/VS Code 可补充精确引用定位 |
| `delete.image`（`force` 开关）/ `file.delete` | 安全/强制删除策略 | CLI 已有 `image delete`（`--force`/`--strategy`），语义已对齐 |
| `scan.fileRefs` / `file.*` | 文件引用级扫描与操作 | CLI 可补充 file-refs 视角命令 |

## 9. 维护说明

### 9.1. 更新触发条件

以下变更应同步更新本文档：

- 新增/删除/重命名 CLI 命令
- 新增/删除/修改 VS Code 命令或 Rule 命令
- 新增/删除/修改 MCP Server 工具
- 功能在应用层之间的迁移（如 CLI -> VS Code）
- 库包能力变更影响应用层功能

### 9.2. PLAN 审查检查

在审查 PLAN 时，应检查：

- 涉及应用层功能变更的 PLAN 是否同步更新本文档
- 新增功能是否已添加到对应的命令/工具列表
- 已对齐功能是否已更新到"已实现的对齐"章节
- 待对齐功能列表是否需要增删调整

### 9.3. 版本历史

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.6 | 2026-09-05 | PLAN-251 M2.6 重建：CLI 命令补 `pack`/`unpack`/`bundle`/`file`，VS Code 补 explorer 命令与 `updateConfigSchema`、移除不存在的 `rule.execute-rule/execute-preset`，MCP 按 `server.ts` 注册表重写（14 工具） |
| v1.5 | 2026-06-28 | 新增 `compress` 和 `resize` CLI 命令，图片管理功能矩阵新增压缩行，已实现对齐新增 PLAN-077 |
| v1.4 | 2026-05-19 | 新增 `analyze` 命令组（`analyze images` / `analyze links`），`image analyze` 迁移为 `analyze images`，新增链接可访问性检测功能矩阵行 |
| v1.3 | 2026-05-02 | 功能矩阵按领域拆分为 4 个子表（图片管理/文档发布/配置管理/Frontmatter），新增"生成初始配置"行，更新 CLI config 命令描述，章节重编号 |
| v1.2 | 2026-05-02 | 移除操作模式说明和实现细节，文档聚焦功能对比 |
| v1.1 | 2026-05-02 | 初始版本：三端完整功能矩阵、云存储支持、交互方式对比、已实现对齐记录、待对齐功能列表 |
