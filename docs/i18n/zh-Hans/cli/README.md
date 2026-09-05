---
title: "@cmtx/cli"
category: guide
sidebar_order: 41
lang: zh-Hans
skip_doc_render: true
---

# @cmtx/cli

[![npm version](https://img.shields.io/npm/v/@cmtx/cli.svg)](https://www.npmjs.com/package/@cmtx/cli)
[![License](https://img.shields.io/npm/l/@cmtx/cli.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Markdown 图片管理命令行工具。支持扫描分析、上传、格式转换，集成 `@cmtx/core`、`@cmtx/asset` 与 `@cmtx/rule-engine`。

## 安装

```bash
pnpm add -g @cmtx/cli
```

## 快速开始

```bash
cmtx analyze images ./docs --depth 2
cmtx image upload article.md --provider aliyun-oss --prefix blog/images
cmtx bundle pack ./article.md --output ./article.zip
```

## 命令

| 命令 | 描述 |
|------|------|
| `analyze` | 资源分析命令组（`images`/`links`/`check-url`） |
| `image` | 图片管理命令组（`download`/`upload`/`compress`/`copy`/`move`/`presign`/`resize`/`cleanup`/`delete`） |
| `file` | 文件命令组（`upload`：上传任意文件） |
| `pack` / `unpack` | 打包/解包 Markdown 自洽 zip |
| `bundle` | Bundle 命令组（`pack`/`upload`：打包并上传到 OSS，输出 EW 导入用 locator key） |
| `publish` | 执行 preset 处理文档（发布/平台适配等） |
| `format` | Markdown/HTML 格式转换 |
| `section-numbers` | 章节编号命令组（`add`/`remove`） |
| `config` | 配置管理 |

## 文档

- [安装与快速开始](./USR-001-getting-started.md)
- [命令参考](./USR-002-commands-reference.md)
- [配置指南](../CFG-001-configuration-reference.md)
- [使用教程](./USR-003-guides.md)
- [故障排查](./USR-004-troubleshooting.md)
- [文档索引](./INDEX.md)

## 许可证

Apache-2.0
