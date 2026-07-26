---
"@cmtx/asset": minor
---

- 新增 `ConfigLoader.resolveStorageAdapter(cmtxConfig, storageId)` 方法，统一配置解析入口，替代各消费者（CLI/VS Code Extension/MCP Server）的内联实现
- 新增 `ResolvedStorage` 和 `BatchConflictStrategy` 公开类型
