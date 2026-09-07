---
title: "@cmtx/cli"
category: guide
sidebar_order: 41
lang: en
skip_doc_render: true
---

# @cmtx/cli

[![npm version](https://img.shields.io/npm/v/@cmtx/cli.svg)](https://www.npmjs.com/package/@cmtx/cli)
[![License](https://img.shields.io/npm/l/@cmtx/cli.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Markdown image management command-line tool. Scan, analyze, upload, download, transfer, format, and adapt images in Markdown files.

## Installation

```bash
pnpm add -g @cmtx/cli
```

## Quick Start

```bash
cmtx analyze images ./docs --depth 2
cmtx image upload article.md --provider aliyun-oss --prefix blog/images
cmtx bundle pack ./article.md --output ./article.zip
```

## Documentation

- [Installation & Getting Started](./USR-001-getting-started.md)
- [Commands Reference](./USR-002-commands-reference.md)
- [Guides](./USR-003-guides.md)
- [Troubleshooting](./USR-004-troubleshooting.md)
- [Index](./INDEX.md)

## License

Apache-2.0
