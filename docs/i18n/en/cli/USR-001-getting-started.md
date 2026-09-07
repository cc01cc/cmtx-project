---
title: "Getting Started"
category: guide
sidebar_group: "命令行工具"
lang: en
---

# Installation & Quick Start

## 1. Prerequisites

- Node.js >= 22.0.0

## 2. Installation

```bash
pnpm add -g @cmtx/cli
```

Verify installation:

```bash
cmtx --version
```

## 3. Command Structure

CLI commands are organized into the following groups:

```
cmtx
├── analyze            # Resource analysis command group
│   ├── images        # Scan and analyze directory images
│   ├── links         # Check link accessibility
│   └── check-url     # Check a single URL accessibility
├── image              # Image management command group
│   ├── download      # Download remote images
│   ├── upload        # Upload local images
│   ├── delete        # Delete specified images
│   ├── copy          # Copy remote images
│   ├── move          # Move remote images
│   ├── cleanup       # Clean up unreferenced images
│   └── presign       # Generate presigned URLs
├── format             # Markdown/HTML conversion
├── section-numbers    # Section number management
│   ├── add           # Add numbers
│   └── remove        # Remove numbers
├── publish            # Execute preset
└── config             # Configuration management
    ├── init          # Create configuration
    └── show          # Display template
```

## 4. Basic Usage

```bash
cmtx <command> [options]
```

## 5. View Help

```bash
cmtx --help
cmtx image --help
cmtx image copy --help
cmtx config --help
cmtx publish --help
```

## 6. Configuration File

### 6.1. Create Configuration File

```bash
cmtx config init
```

Use a custom filename:

```bash
cmtx config init --output-file .cmtx/config.yaml
```

Force overwrite an existing file:

```bash
cmtx config init --force
```

### 6.2. Display Configuration Template

```bash
cmtx config show
```

### 6.3. Configuration File Discovery

When `--config` is not specified, the CLI automatically traverses parent directories to find:

1. `cmtx.config.yaml`
2. `.cmtx/config.yaml`

Traverses up to 10 directory levels.

### 6.4. Environment Variables

Credentials can be passed via environment variables to avoid exposing sensitive information in command history.

For the complete list of environment variables, see [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables).

```bash
CMTX_ALIYUN_ACCESS_KEY_ID=your_key \
CMTX_ALIYUN_ACCESS_KEY_SECRET=your_secret \
CMTX_ALIYUN_BUCKET=my-bucket \
cmtx image upload ./article.md --prefix blog/images
```

## 7. Quick Examples

```bash
# Analyze images in a directory
cmtx analyze images ./docs --depth 2

# Check links in a file
cmtx analyze links ./docs/article.md

# Upload images to Aliyun OSS
cmtx image upload ./article.md --provider aliyun-oss --prefix blog/images

# Clean up unreferenced images
cmtx image cleanup ./assets --strategy trash

# Add section numbers to Markdown
cmtx section-numbers add ./article.md --in-place
```
