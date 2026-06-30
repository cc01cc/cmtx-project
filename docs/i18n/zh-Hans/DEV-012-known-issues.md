---
title: DEV-012 -- 已知问题
category: dev-guide
sidebar_order: 12
lang: zh-Hans
---

# DEV-012: 已知问题

> **编辑规范**：本文档仅追踪 **当前未修复** 的已知问题。已修复的变更（如 `2edeca4d` 修复了链接提取反引号问题）属于 CHANGELOG / release notes 范畴，不应记录在此。新增条目前请确认该问题在当前代码库中仍然存在。

## 1. CLI 问题

### 1.1. verbose 不显示 config 加载状态

`cmtx section-numbers add --verbose` 只输出文件路径，不输出 config 是否加载成功、加载了哪些值。排错时无法判断配置来源。

**影响范围**：`@cmtx/cli` 的 section-numbers 命令组

**建议修复**：`loadSectionNumbersConfig` 成功加载配置时输出 `formatInfo` 日志，失败时输出 `formatWarn`。

## 2. 构建问题

### 2.1. ali-oss 补丁维护负担

`ali-oss` 需要 pnpm patch 才能兼容 TypeScript 的 isolatedModules 模式。补丁文件随 SDK 升级需重新生成，增加了发布维护成本。

**影响范围**：`@cmtx/storage` 的 Aliyun OSS 适配器

**建议修复**：评估是否可以用 `@aws-sdk/client-s3` 兼容 OSS 协议替代 `ali-oss`。
