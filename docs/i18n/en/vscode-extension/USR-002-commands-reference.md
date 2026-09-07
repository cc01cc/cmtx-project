---
title: "Commands Reference"
category: guide
sidebar_group: "VS Code 扩展"
lang: en
---

# Commands Reference

## 1. Command List

| Command | Description |
|---------|-------------|
| `CMTX: Upload selected images` | Upload images within selected text |
| `CMTX: Upload images in current file` | [Explorer Context] Upload all local images in the .md file |
| `CMTX: Upload images in directory` | [Explorer Context] Upload images in all .md files within a directory |
| `CMTX: Delete unused images in directory` | [Explorer Context] Scan and delete orphan images not referenced by any .md in a directory |
| `CMTX: Download images in file` | Download remote images to local |
| `CMTX: Delete image...` | Delete a specified image |
| `CMTX: Convert images to HTML format` | Convert Markdown images to HTML |
| `CMTX: Set image width...` | Set image width using QuickPick |
| `CMTX: Increase image size (zoom in)` | Increase image width (Ctrl+Up) |
| `CMTX: Decrease image size (zoom out)` | Decrease image width (Ctrl+Down) |
| `CMTX: Apply preset...` | Apply a preset |
| `CMTX: Add/Update section numbers` | Add/update section numbers |
| `CMTX: Remove section numbers` | Remove section numbers |
| `CMTX: Clear presigned URL cache` | Clear presigned URL cache |
| `CMTX: Toggle presigned URLs` | Toggle presigned URL functionality |
| `CMTX: Create configuration...` | Create CMTX configuration file |
| `CMTX: Update configuration schema` | Update configuration schema |
| `CMTX: Refresh configuration (reload window to apply)` | Refresh configuration (requires window reload to take effect) |
| `CMTX: Reload window to apply config changes` | Reload window to apply configuration changes |

## 2. Rule Mode Commands

| Command | Description |
|---------|-------------|
| `CMTX (Rule): Upload images` | Upload images (rule mode) |
| `CMTX (Rule): Download remote images` | Download remote images (rule mode) |
| `CMTX (Rule): Delete image` | Delete image (rule mode) |
| `CMTX (Rule): Convert images to HTML` | Convert images to HTML (rule mode) |
| `CMTX (Rule): Resize image` | Resize image (rule mode) |
| `CMTX (Rule): Transfer images` | Transfer images across storage providers (rule mode) |
| `CMTX (Rule): Generate frontmatter ID` | Generate frontmatter ID |
| `CMTX (Rule): Generate frontmatter slug` | Generate frontmatter slug |
| `CMTX (Rule): Convert title to frontmatter` | Convert title to frontmatter |
| `CMTX (Rule): Strip frontmatter` | Strip frontmatter |
| `CMTX (Rule): Add frontmatter date` | Add frontmatter date |
| `CMTX (Rule): Add frontmatter updated date` | Add frontmatter updated date |
| `CMTX (Rule): Promote headings` | Promote heading levels |
| `CMTX (Rule): Add section numbers` | Add section numbers (rule mode) |
| `CMTX (Rule): Remove section numbers` | Remove section numbers (rule mode) |

## 3. Keyboard Shortcuts

| Shortcut | Command | Prerequisite |
|----------|---------|-------------|
| `Ctrl+Shift+H` | Convert to HTML format | Selected Markdown content |
| `Ctrl+Up` | Increase image width | Selected text (`editorHasSelection`) |
| `Ctrl+Down` | Decrease image width | Selected text (`editorHasSelection`) |

## 4. Command Access Methods

### 4.1. Explorer Context Menu

Displayed when right-clicking a Markdown file or directory in the file explorer:

- `Upload images in current file` — Upload images in the current file
- `Upload images in directory` — Upload images in all Markdown files within a directory
- `Delete unused images in directory` — Delete unreferenced images within a directory

**Note**: Explorer context commands are **not** shown in the command palette (`when: false`); they can only be accessed via the context menu.

### 4.2. Editor Context Menu

Displayed when right-clicking in the Markdown editor, shows the CMTX submenu:

- `Upload selected images` — Upload images within selected text (requires selection)
- `Set image width...` — Set image width (requires selection)
- `Increase image size (zoom in)` — Increase image width (requires selection)
- `Decrease image size (zoom out)` — Decrease image width (requires selection)
- `Convert images to HTML format` — Convert to HTML format (requires selection)
- `Apply preset...` — Apply a preset

### 4.3. Command Palette

Open the command palette with `Ctrl+Shift+P` and search for `CMTX:` to see all available commands.

Some commands are only available under specific conditions:
- Commands requiring text selection are only shown when `editorHasSelection` is true
- Explorer context commands are not displayed in the command palette
