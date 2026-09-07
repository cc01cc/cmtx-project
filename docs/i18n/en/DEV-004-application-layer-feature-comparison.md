---
title: DEV-004 - Application Layer Feature Comparison
lang: en
---

# DEV-004: Application Layer Feature Comparison (CLI / VS Code / MCP Server)

> **Dynamic document**: This document is continuously updated as application layer features evolve.
> When adding or modifying application layer features, this document should be reviewed and updated in sync.

## 1. Feature Matrix Overview

### 1.1. Image Management

| Feature | CLI | VS Code | MCP Server | Shared Library |
|---------|:---:|:-------:|:----------:|----------------|
| Upload images | `image upload` | `Upload selected` / explorer context upload | `upload.preview` / `upload.run` / `file.upload` | `@cmtx/asset` |
| Download remote images | `image download` | `explorer.downloadImages` | `file.download` | `@cmtx/asset/download` |
| Delete images | `image delete` | `Delete image...` | `delete.image` / `file.delete` | `@cmtx/asset` |
| Clean up unreferenced images | `image cleanup` | `explorer.cleanupDirectory` | `cleanup.images` | `@cmtx/asset` |
| Copy remote images | `image copy` | N/A | N/A (`transfer.preview` previews transfer) | `@cmtx/asset/transfer` |
| Move remote images | `image move` | N/A | N/A | `@cmtx/asset/transfer` |
| Analyze remote images | N/A | N/A | `transfer.analyze` / `transfer.preview` | `@cmtx/asset/transfer` |
| Scan local images | `analyze images` | Analyze and report | `scan.analyze` / `scan.fileRefs` | `@cmtx/asset/file` |
| Check link accessibility | `analyze links` / `analyze check-url` | N/A | N/A | `@cmtx/asset` (link-check) |
| Resize images | `image resize` | `Set/Zoom In/Zoom Out` / `rule.resize-image` | N/A | `@cmtx/rule-engine` |
| Compress images | `image compress` | N/A | N/A | `@cmtx/asset/compress` |
| Generate presigned URLs | `image presign` | Preview auto-generate + Toggle + Cache | N/A | `@cmtx/storage` |
| Find image references | N/A | `Find references` | `find.filesReferencingImage` / `find.referenceDetails` | `@cmtx/core` |

### 1.2. Document Publishing & Format Processing

| Feature | CLI | VS Code | MCP Server | Shared Library |
|---------|:---:|:-------:|:----------:|----------------|
| Document processing (publish/platform adaptation/etc.) | `publish` | `Apply preset` | N/A | `@cmtx/rule-engine` |
| Markdown <-> HTML | `format` | `Convert to HTML` | N/A | `@cmtx/rule-engine` |
| Pack self-contained zip | `pack` / `bundle pack` | N/A | N/A | `@cmtx/asset/pack` |
| Unpack zip | `unpack` | N/A | N/A | `@cmtx/asset/pack` |
| Upload bundle to OSS | `bundle upload` | N/A | N/A | `@cmtx/storage` |
| Upload arbitrary files | `file upload` | N/A | `file.upload` | `@cmtx/storage` |

### 1.3. Configuration Management

| Feature | CLI | VS Code | MCP Server | Shared Library |
|---------|:---:|:-------:|:----------:|----------------|
| Configuration management | `config` (show) | Wizard/refresh/reload | Environment variables / tool parameters | `@cmtx/asset/config` |
| Generate initial config | `config init` | `Create configuration...` | N/A (env vars/tool params) | `@cmtx/asset/config` |

### 1.4. Frontmatter & Document Metadata

| Feature | CLI | VS Code | MCP Server | Shared Library |
|---------|:---:|:-------:|:----------:|----------------|
| Section numbering | `section-numbers add/remove` | `Add/Remove section numbers` / Rule | N/A | `@cmtx/rule-engine` |
| Metadata management | N/A | Multiple commands / Rule | N/A | `@cmtx/rule-engine` |
| Heading promotion | N/A | Rule `promote-headings` | N/A | `@cmtx/rule-engine` |

## 2. CLI Commands

| Command | Description | Library Dependencies | Independent Implementation |
|---------|-------------|----------------------|----------------------------|
| `analyze images <searchDir>` | Scan and analyze images in Markdown files | `@cmtx/asset/file` | formatter |
| `analyze links <filePath>` | Check link accessibility in files | `@cmtx/asset` | formatter |
| `image upload <filePath>` | Upload images to object storage and replace references | `@cmtx/storage`, `@cmtx/rule-engine` | formatter, logger |
| `image download <file>` | Download remote images from Markdown | `@cmtx/asset/download` | formatter |
| `image copy <file>` | Copy remote images to target storage | `@cmtx/asset/transfer`, `@cmtx/storage` | formatter, logger |
| `image move <file>` | Move remote images (deletes source by default) | `@cmtx/asset/transfer` (reuses copy) | formatter |
| `image presign [input]` | Generate presigned URLs | `@cmtx/storage` | formatter, logger |
| `image cleanup [searchDir]` | Clean up unreferenced images | `@cmtx/asset` | formatter |
| `image delete <imagePath..>` | Delete images safely (reference check + batch) | `@cmtx/asset` | formatter |
| `pack <input>` | Pack a self-contained Markdown zip | `@cmtx/asset/pack` | formatter |
| `unpack <input>` | Unpack a zip to a directory | `@cmtx/asset/pack` | formatter |
| `bundle pack <input>` | Pack an article.zip (with manifest) | `@cmtx/asset/pack` | formatter |
| `bundle upload <input>` | Upload a bundle zip to OSS, print locator key | `@cmtx/storage` | formatter |
| `file upload <filePath>` | Upload arbitrary files | `@cmtx/storage` | formatter |
| `config <action>` | Configuration management (init/show) | `@cmtx/asset/config` | formatter |
| `publish <input>` | Document processing (publish/platform adaptation etc.) | `@cmtx/rule-engine` | formatter, logger |
| `format <file>` | Markdown <-> HTML format conversion | `@cmtx/rule-engine` | formatter |
| `section-numbers add/remove <file>` | Add/remove section numbers | `@cmtx/rule-engine` | formatter |

## 3. VS Code Commands

### 3.1. Regular Commands

| Command ID | Title | Description |
|------------|-------|-------------|
| `cmtx.image.upload` | Upload selected images | Upload images from selected text |
| `cmtx.image.formatToHtml` | Convert images to HTML format | Markdown to HTML |
| `cmtx.image.setWidth` | Set image width... | Set image width |
| `cmtx.image.zoomIn` | Increase image size (zoom in) | Zoom in (Ctrl+Up) |
| `cmtx.image.zoomOut` | Decrease image size (zoom out) | Zoom out (Ctrl+Down) |
| `cmtx.applyPreset` | Apply preset... | Apply platform adaptation preset |
| `cmtx.configInit` | Create configuration... | Create configuration wizard |
| `cmtx.updateConfigSchema` | Update configuration schema | Update configuration schema |
| `cmtx.clearPresignedCache` | Clear presigned URL cache | Clear presigned URL cache |
| `cmtx.togglePresignedUrls` | Toggle presigned URLs | Toggle presigned URLs |
| `cmtx.image.delete` | Delete image... | Delete image |
| `cmtx.refreshConfig` | Refresh configuration (reload window to apply) | Refresh configuration |
| `cmtx.reloadWindow` | Reload window to apply config changes | Reload window |
| `cmtx.addSectionNumbers` | Add/Update section numbers | Add/update section numbers |
| `cmtx.removeSectionNumbers` | Remove section numbers | Remove section numbers |

### 3.2. Explorer Context Commands

| Command ID | Title | Description |
|------------|-------|-------------|
| `cmtx.explorer.uploadFile` | Upload images in current file | Upload images in the current file |
| `cmtx.explorer.uploadDirectory` | Upload images in directory | Upload images in a directory |
| `cmtx.explorer.cleanupDirectory` | Delete unused images in directory | Delete unused images in a directory |
| `cmtx.explorer.downloadImages` | Download images in file | Download remote images in a file |

### 3.3. Rule Mode Commands (15, matching the manifest)

### 3.3. Rule Mode Commands (15, matching the manifest)

| Command ID | Title | Description |
|------------|-------|-------------|
| `cmtx.rule.upload-images` | Upload images | Rule mode upload images |
| `cmtx.rule.frontmatter-id` | Generate frontmatter ID | Rule mode generate ID |
| `cmtx.rule.frontmatter-slug` | Generate frontmatter slug | Rule mode generate slug (supports transform/extract/ai) |
| `cmtx.rule.frontmatter-title` | Convert title to frontmatter | Rule mode title to frontmatter |
| `cmtx.rule.strip-frontmatter` | Strip frontmatter | Rule mode remove frontmatter |
| `cmtx.rule.promote-headings` | Promote headings | Rule mode promote headings |
| `cmtx.rule.add-section-numbers` | Add section numbers | Rule mode add section numbers |
| `cmtx.rule.remove-section-numbers` | Remove section numbers | Rule mode remove section numbers |
| `cmtx.rule.convert-images` | Convert images to HTML | Rule mode convert images to HTML |
| `cmtx.rule.frontmatter-date` | Add frontmatter date | Rule mode add date |
| `cmtx.rule.frontmatter-updated` | Add frontmatter updated date | Rule mode add updated date |
| `cmtx.rule.download-images` | Download remote images | Rule mode download remote images |
| `cmtx.rule.delete-image` | Delete image | Rule mode delete image |
| `cmtx.rule.resize-image` | Resize image | Rule mode resize |
| `cmtx.rule.transfer-images` | Transfer images | Rule mode cross-storage image transfer (copy/move) |

## 4. MCP Server Tools (14, matching the `server.ts` registry)

### 4.1. Scan & Analysis

| Tool | Description |
|------|-------------|
| `scan.analyze` | Scan local images and references |
| `scan.fileRefs` | Scan all file references in Markdown files |

### 4.2. File Operations

| Tool | Description |
|------|-------------|
| `file.upload` | Upload local file references to cloud storage |
| `file.download` | Download remote file references to local |
| `file.delete` | Delete a file with reference check |

### 4.3. Upload Workflow

| Tool | Description |
|------|-------------|
| `upload.preview` | Preview upload changes (dry-run) |
| `upload.run` | Execute upload and replace references |

### 4.4. Transfer Workflow

| Tool | Description |
|------|-------------|
| `transfer.analyze` | Analyze remote images for transfer |
| `transfer.preview` | Preview transfer changes |
| `transfer.execute` | Execute remote image transfer |

### 4.5. Reference Finding

| Tool | Description |
|------|-------------|
| `find.filesReferencingImage` | List files referencing an image |
| `find.referenceDetails` | Get reference details (line/column location) |

### 4.6. Delete & Cleanup

| Tool | Description |
|------|-------------|
| `delete.image` | Delete image with reference check (`force=true` skips the check) |
| `cleanup.images` | Clean up unreferenced images in a directory |

## 5. Cloud Storage Support Comparison

| Cloud Storage | CLI | VS Code | MCP Server |
|---------------|:---:|:-------:|:----------:|
| Alibaba Cloud OSS | `image upload`/`copy`/`move`/`presign`/`bundle upload`/`file upload` | `upload`/`download`/`delete` | `upload.run`/`transfer.execute`/`file.upload` |
| Tencent Cloud COS | `image upload`/`copy`/`move`/`presign`/`bundle upload`/`file upload` | `upload`/`download`/`delete` | `upload.run`/`transfer.execute`/`file.upload` |

## 6. Interaction Mode Comparison

| Dimension | CLI | VS Code | MCP Server |
|-----------|-----|---------|------------|
| Operation method | Command-line batch operations | Command palette/shortcuts/context menu/status bar/Code Action | AI Agent tool invocation |
| Use case | CI/CD, script automation, batch processing | Real-time editing, interactive operations, instant preview | AI Agent-driven workflows |
| Rule mode | N/A | 15 Rule commands + Preset execution | N/A |
| Markdown preview | N/A | Integrated preview + presigned URLs + Toggle | N/A |
| Credential passing | Config file/environment variables | Config file + Settings | Tool parameters/environment variables |

## 7. Aligned Features

| Feature | Alignment Content | Related PLAN | Completion Date |
|---------|------------------|--------------|-----------------|
| Presigned URLs | VS Code added Toggle and Cache clear commands | PLAN-002 | 2026-05-01 |
| URL existence check | `@cmtx/asset` added URL existence check API | PLAN-003 | 2026-05-01 |
| Text URL check | Extract URLs from text and check existence | PLAN-004 | 2026-05-02 |
| Link accessibility CLI | CLI added `analyze links` command + `analyze` command group | SPRINT-020 | 2026-05-19 |
| CHANGELOG workflow | Dual-track CHANGELOG process implemented | PLAN-005 | 2026-05-02 |
| Credential factory | CLI upload/presign/copy unified with `@cmtx/storage.createCredentials` | PLAN-009 | 2026-05-01 |
| Rule engine context | CLI/VS Code unified with `@cmtx/rule-engine` context factory | PLAN-010 | 2026-05-02 |
| CLI streamlining | ConfigLoader directly uses `@cmtx/asset/config` | PLAN-011 | 2026-05-02 |
| Presign URL parsing | CLI presign uses `new URL()` to simplify parsing | PLAN-012 | 2026-05-02 |
| User doc split | Application layer user docs split and reorganized | PLAN-013 | 2026-05-02 |

## 8. Pending Alignment

### 8.1. Features CLI Should Add (Migrated from VS Code)

| Priority | Feature | Suggestion |
|----------|---------|------------|
| ~~P2~~ | ~~Standalone image delete~~ | ~~Add `delete` command~~ [OK] `image delete` (`--strategy`/`--force`/`--remove-references`) |
| ~~P2~~ | ~~Image resize~~ | ~~Add `resize` command~~ [OK] PLAN-077 |
| ~~P2~~ | ~~Image compress~~ | ~~Add `compress` command~~ [OK] PLAN-077 |
| ~~P3~~ | ~~Section numbering~~ | ~~Add `section-numbers` command (add/remove)~~ [OK] |
| ~~P3~~ | ~~Link accessibility check~~ | ~~Add `analyze links` command~~ [OK] |
| P3 | Frontmatter management | Add `frontmatter` subcommands (generate-id/convert-title/add-date) |
| P3 | Find references | Add `find-refs` command to find all image reference locations |

### 8.2. Features VS Code Should Add (Migrated from CLI)

| Priority | Feature | Suggestion |
|----------|---------|------------|
| P1 | Copy/migrate remote images | Add `Copy remote images` / `Move remote images` commands |
| P2 | Bidirectional format conversion | Support HTML -> Markdown reverse conversion |
| P2 | Batch platform adaptation | Support directory batch processing (like CLI's `--out-dir`) |
| P3 | Download advanced options | Support domain filtering, concurrency control, naming templates |

### 8.3. MCP Server Exclusive Features

| Feature | Description | Suggested Alignment |
|---------|-------------|---------------------|
| `transfer.analyze` / `transfer.preview` | Remote image transfer analysis and preview | CLI could add transfer analysis capability |
| `find.referenceDetails` | Get exact line/column reference location | CLI/VS Code could add precise reference location |
| `delete.image` (`force` flag) / `file.delete` | Safe/force delete strategy | Aligned: CLI `image delete` (`--force`/`--strategy`) |
| `scan.fileRefs` / `file.*` | File-reference-level scan and operations | CLI could add file-refs view commands |

## 9. Maintenance Notes

### 9.1. Update Triggers

The following changes should trigger an update to this document:

- Adding/removing/renaming CLI commands
- Adding/removing/modifying VS Code commands or Rule commands
- Adding/removing/modifying MCP Server tools
- Feature migration between application layers (e.g. CLI -> VS Code)
- Library package capability changes affecting application layer

### 9.2. PLAN Review Check

When reviewing a PLAN, check:

- Does the PLAN involving application layer feature changes synchronously update this document?
- Are new features added to the corresponding command/tool lists?
- Are aligned features updated in the "Aligned Features" section?
- Does the pending alignment list need additions or removals?

### 9.3. Version History

| Version | Date | Changes |
|---------|------|---------|
| v1.5 | 2026-09-05 | PLAN-251 M2.6 rebuild: CLI adds `pack`/`unpack`/`bundle`/`file`, VS Code adds explorer commands + `updateConfigSchema`, removes nonexistent `rule.execute-rule/execute-preset`, MCP rewritten per `server.ts` registry (14 tools) |
| v1.4 | 2026-05-19 | Added `analyze` command group (`analyze images` / `analyze links`), `image analyze` migrated to `analyze images`, added link accessibility detection feature matrix row |
| v1.3 | 2026-05-02 | Feature matrix split into 4 subtables (Image Management/Document Publishing/Config Management/Frontmatter), added "Generate initial config" row, updated CLI config command description, renumbered sections |
| v1.2 | 2026-05-02 | Removed operation mode explanation and implementation details, document focuses on feature comparison |
| v1.1 | 2026-05-02 | Initial version: full three-end feature matrix, cloud storage support, interaction mode comparison, aligned feature records, pending feature list |
