---
title: "VS Code Extension - Publishing Guide"
lang: en
---

# DEV-006: CMTX VS Code Extension Publishing Guide

> This document records the publishing process and version management strategy for the CMTX VS Code extension.
>
> Publishing Extensions | Visual Studio Code Extension API: <https://code.visualstudio.com/api/working-with-extensions/publishing-extension>

## 1. Version Strategy

### 1.1. Version Number Rules

| Type      | Version Format         | Example                     | Description                |
| --------- | ---------------------- | --------------------------- | -------------------------- |
| Preview   | `major.odd.patch`      | `0.1.0`, `0.1.1`, `0.3.0`   | Development version, for testing |
| Stable    | `major.even.patch`     | `0.2.0`, `0.4.0`            | Stable version, released to users |

### 1.2. Current Version Roadmap

- `0.1.x` - Preview version (current)
- `0.2.x` - First stable version (upcoming)
- `0.3.x` - Next preview version (requires 0.2.x stable first)
- `0.4.x` - Next stable version

**Important**: Preview versions are iterative development based on stable versions; a stable version must exist before subsequent preview versions.

### 1.3. Manual Version Control

The version number in `package.json` is manually controlled by the developer; scripts do not modify it automatically:

- Development version: running `package:dev` automatically appends a timestamp suffix (e.g., `0.1.0-dev.20260428T123645`)
- When publishing a preview version, manually set `version` to an `odd.minor` number (e.g., `0.1.0`)
- When publishing a stable version, manually set `version` to an `even.minor` number (e.g., `0.2.0`)

---

## 2. Publishing Commands

### 2.1. Command Overview

```bash
# Preview
pnpm -F cmtx-vscode package:prerelease    # Package preview version
vsce publish --pre-release --no-dependencies    # Publish preview version (no pnpm script)

# Stable
pnpm -F cmtx-vscode package:prod        # Package stable version
vsce publish --no-dependencies        # Publish stable version (no pnpm script)

# Development (local testing)
pnpm -F cmtx-vscode package:dev           # Package dev version (with timestamp)
```

### 2.2. Using vsce Directly

```bash
# Preview
vsce publish --pre-release --no-dependencies

# Stable
vsce publish --no-dependencies
```

---

## 3. Publishing Process

### 3.1. Pre-publish Checklist

Execute a full pre-publish validation checklist before publishing.

### 3.2. Publishing a Preview Version

```bash
# 1. Manually modify package.json version number (e.g., 0.1.0)
# Edit the version field in packages/vscode-extension/package.json

# 2. Build
pnpm -F cmtx-vscode build

# 3. Package and publish preview version
pnpm -F cmtx-vscode package:prerelease
vsce publish --pre-release --no-dependencies (no pnpm script)
```

### 3.3. Publishing a Stable Version

```bash
# 1. Manually modify package.json version number (e.g., 0.2.0)

# 2. Build
pnpm -F cmtx-vscode build

# 3. Package and publish stable version
pnpm -F cmtx-vscode package:prod
vsce publish --no-dependencies (no pnpm script)
```

---

## 4. Version Increment Examples

### 4.1. Preview Version Increment

```bash
# From 0.1.0 to 0.1.1
# First modify package.json version to 0.1.1
pnpm -F cmtx-vscode package:prerelease
vsce publish --pre-release --no-dependencies (no pnpm script)

# Or use vsce auto-increment
vsce publish patch --pre-release
```

### 4.2. Stable Version Increment

```bash
# From 0.2.0 to 0.2.1
# First modify package.json version to 0.2.1
pnpm -F cmtx-vscode package:prod
vsce publish --no-dependencies (no pnpm script)

# Or use vsce auto-increment
vsce publish patch
```

### 4.3. Preview to Stable

```bash
# Current preview is 0.1.5, release stable 0.2.0
# Modify package.json version to 0.2.0
pnpm -F cmtx-vscode package:prod
vsce publish --no-dependencies (no pnpm script)
```

### 4.4. Stable to Next Preview

```bash
# Current stable is 0.2.0, release next preview 0.3.0
# Modify package.json version to 0.3.0
pnpm -F cmtx-vscode package:prerelease
vsce publish --pre-release --no-dependencies (no pnpm script)
```

---

## 5. Frequently Asked Questions

### 5.1. Q1: How to check the currently published version?

Visit the Marketplace management page:
<https://marketplace.visualstudio.com/manage/publishers/cc01cc>

### 5.2. Q2: Will preview version users auto-update to the stable version?

- If the stable version number is higher, they will auto-update to the stable version
- If the preview version number is higher, they will stay on the preview version

### 5.3. Q3: How to prevent preview version users from upgrading to the stable version?

Always keep the preview version number > stable version number.

For example:

- Stable: `0.2.0`
- Preview: `0.3.0`, `0.3.1`, ...

### 5.4. Q4: What if publishing fails?

Check the following:

1. Is the vsce version up to date: `pnpm add -g @vscode/vsce@latest`
2. Is the PAT valid and has the correct permissions (requires Marketplace Manage permission)
3. Is the version number format correct (only `major.minor.patch`, does not support `-beta` etc.)
4. Is the network working

### 5.5. Q5: What is a Pre-release version?

According to the VS Code official documentation, the pre-release feature has been supported since VS Code 1.63.0. Pre-release versions allow users to install pre-release builds in VS Code or VS Code Insiders to get the latest features before the official release.

Reference: <https://code.visualstudio.com/api/working-with-extensions/publishing-extension#prerelease-extensions>

---

## 6. Related Links

| Resource              | URL                                                                               |
| --------------------- | --------------------------------------------------------------------------------- |
| VS Code Official Publishing Doc | <https://code.visualstudio.com/api/working-with-extensions/publishing-extension> |
| VS Marketplace Management | <https://marketplace.visualstudio.com/manage>                                     |
| vsce GitHub           | <https://github.com/microsoft/vscode-vsce>                                        |
| Azure DevOps PAT      | <https://go.microsoft.com/fwlink/?LinkId=307137>                                  |

---

**Document ID**: DEV-006
**Last Updated**: 2026-04-28
