---
title: "@cmtx/mcp-server"
category: guide
sidebar_order: 42
lang: en
skip_doc_render: true
---

# @cmtx/mcp-server

[![npm version](https://img.shields.io/npm/v/@cmtx/mcp-server.svg)](https://www.npmjs.com/package/@cmtx/mcp-server)
[![License](https://img.shields.io/npm/l/@cmtx/mcp-server.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Model Context Protocol (MCP) server for Markdown asset management. Lets AI agents scan, upload, transfer, and delete images without handling cloud credentials directly.

## Installation

```bash
pnpm install @cmtx/mcp-server
```

## Quick Start

Claude Desktop configuration:

See [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables) for the full list of environment variable names.

```json
{
    "mcpServers": {
        "cmtx": {
            "command": "node",
            "args": ["path/to/mcp-server/dist/server.mjs"],
            "env": {
                "CMTX_ALIYUN_REGION": "oss-cn-hangzhou",
                "CMTX_ALIYUN_BUCKET": "my-bucket",
                "CMTX_ALIYUN_ACCESS_KEY_ID": "your-key-id",
                "CMTX_ALIYUN_ACCESS_KEY_SECRET": "your-secret"
            }
        }
    }
}
```

## Documentation

- [Installation & Setup](./USR-001-installation-setup.md)
- [Tools Reference](./USR-002-tools-reference.md)
- [Configuration Guide](../CFG-001-configuration-reference.md)
- [Agent Integration](./USR-003-agent-integration.md)
- [Error Handling](./USR-004-error-handling.md)
- [Index](./INDEX.md)

## License

Apache-2.0
