---
title: "Getting Started"
category: guide
sidebar_group: "VS Code 扩展"
lang: en
---

# Installation & Quick Start

## 1. Installation

Install from the VS Code Marketplace `cc01cc.cmtx-vscode`, or using the command:

```bash
code --install-extension cc01cc.cmtx-vscode
```

## 2. Requirements

- VS Code 1.110.0 or higher

## 3. VS Code Settings

The extension provides the following VS Code settings:

| Setting | Type | Description |
|---------|------|-------------|
| `cmtx.configDir` | string | CMTX configuration file directory path |
| `cmtx.presignedUrls.enabled` | boolean | Enable presigned URL functionality |

Search for `cmtx` in VS Code settings to find these options.

## 4. Quick Start

1. After installing the extension, open the command palette (Ctrl+Shift+P) and search for `CMTX:` to see all available commands
2. Run `CMTX: Create configuration...` to create a `.cmtx/config.yaml` configuration file
3. Configure cloud storage credentials (see [CFG-001 - Configuration Reference](../CFG-001-configuration-reference.md))
4. Use `CMTX: Upload selected images` to upload local images in Markdown

## 5. Command Access Methods

Extension commands can be accessed through the following methods:

- **Command Palette** (Ctrl+Shift+P): All CMTX commands
- **Explorer Context Menu**: File/directory related commands (Markdown files only)
- **Editor Context Menu**: In-editor commands (requires selection)

Some commands are only displayed when specific conditions are met:
- Zoom commands (`Ctrl+Up`/`Ctrl+Down`) require selected text (`editorHasSelection`)
- Explorer context menu commands only appear on Markdown files
