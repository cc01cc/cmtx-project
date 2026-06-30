---
title: DEV-012 - Known Issues
lang: en
---

# DEV-012: Known Issues

> **Editorial note**: This document only tracks **currently unresolved** known issues. Fixed changes (e.g., `2edeca4d` fixed the link extraction backtick issue) belong in CHANGELOG / release notes and should not be recorded here. Before adding a new entry, confirm the issue still exists in the current codebase.

## 1. CLI Issues

### 1.1. verbose Does Not Show Config Loading Status

`cmtx section-numbers add --verbose` only outputs file paths, not whether config was loaded successfully or which values were loaded. It is impossible to determine the config source when debugging.

**Scope**: `@cmtx/cli` section-numbers command group

**Suggested Fix**: Output `formatInfo` log when `loadSectionNumbersConfig` loads config successfully, output `formatWarn` on failure.

## 2. Build Issues

### 2.1. ali-oss Patch Maintenance Burden

`ali-oss` requires pnpm patch to be compatible with TypeScript's isolatedModules mode. The patch file needs regeneration when the SDK is upgraded, increasing release maintenance cost.

**Scope**: `@cmtx/storage` Aliyun OSS adapter

**Suggested Fix**: Evaluate whether `@aws-sdk/client-s3` with OSS protocol compatibility can replace `ali-oss`.
