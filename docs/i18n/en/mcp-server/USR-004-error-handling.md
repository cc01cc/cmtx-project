---
title: "Error Handling"
category: guide
sidebar_group: "AI Agent（MCP）"
lang: en
---

# Error Handling

> This document is intended for the end users of the MCP Server: AI Agents. Provide this document to the Agent or let it read it directly.

## 1. Error Codes

Standard JSON-RPC 2.0 error codes:

| Code | Message | Description |
|------|---------|-------------|
| 4101 | Missing credentials | Missing cloud storage credentials or configuration |
| 4300 | Transfer failed | Transfer operation failed |
| 4400 | Invalid JSON / Unknown tool / Unknown method | JSON parsing failure, unknown tool or method |
| 5000 | Internal error | Generic server error |

## 2. Testing

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"scan.analyze","arguments":{"projectRoot":".","searchDir":"./docs"}}}' | \
node packages/mcp-server/dist/server.mjs
```
