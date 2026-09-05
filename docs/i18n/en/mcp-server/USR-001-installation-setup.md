---
title: "Installation & Setup"
category: guide
sidebar_group: "AI Agent（MCP）"
lang: en
---

# Installation & Configuration

> This document is intended for the end users of the MCP Server: AI Agents. Provide this document to the Agent or let it read it directly.

## 1. Prerequisites

- Node.js >= 22.0.0

## 2. Installation

### 2.1. Using npx (Recommended)

```bash
npx -y @cmtx/mcp-server
```

### 2.2. Using pnpm

```bash
pnpm install @cmtx/mcp-server
```

## 3. Claude Desktop Configuration

For complete environment variable names, see [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables).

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

## 4. Claude Code / Cursor

```bash
claude mcp add cmtx npx -y @cmtx/mcp-server
```

## 5. Environment Variables

Credentials can be passed via environment variables or tool call parameters.

For the complete list of environment variables, see [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables).

### 5.1. Credential Resolution Flow

```
1. Tool call parameters (e.g. upload.run's region, bucket)
2. Environment variables (CMTX_ALIYUN_*)
3. Configuration file (cmtx.config.yaml)
```

An error is raised when any of the three sources is missing required fields.

## 6. Verify Installation

Test whether the MCP server is working correctly:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | \
node packages/mcp-server/dist/server.mjs
```
