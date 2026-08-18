---
title: "@cmtx/remote"
category: guide
lang: zh-Hans
skip_doc_render: true
---

# @cmtx/remote

[![License](https://img.shields.io/npm/l/@cmtx/storage.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

`cmtx-remote` 协议客户端核心库：远程 Markdown 文档工作区同步。纯 TypeScript 零运行时依赖，服务端实现协议规范 [DEV-017](https://github.com/cc01cc/cmtx-project/blob/develop/docs/i18n/zh-Hans/DEV-017-cmtx-remote-protocol.md) 即可接入（参考实现：Ember Works）。

## 1. 功能特性

- **协议客户端**：manifest 发现（`.well-known/cmtx-remote`）、documents 只读层、drafts 写入工作区、changes feed、images 一步上传
- **乐观锁**：`If-Match` 头（etag 优先，缺省由 revision 构造 `"r<N>"`），冲突抛 `RemoteApiError`（code=`conflict`，details 含 currentRevision/currentEtag）
- **五态同步状态机**：`classifyState` 纯函数判定 synced / local-ahead / remote-ahead / conflict / deleted-remote
- **状态目录**：`<workspace>/.cmtx/remote/<scope>/`（state.json + base 副本，scope = base URL 哈希，多空间共存）
- **同步引擎**：pull（origin 自滤防推送回显、deleted-remote 移 `.cmtx/trash` 绝不静默删除）、冲突三选（用远端/本地强推/存冲突副本）、草稿推送
- **diff3 合并**：LCS 三方合并，保守 GNU diff3 冲突语义
- **双产物**：CJS + ESM + DTS（tsdown）

## 2. 安装

```bash
pnpm add @cmtx/remote
```

## 3. 快速开始

```ts
import { createRemoteClient, createSyncStateStore, createSyncEngine } from "@cmtx/remote";

const client = createRemoteClient({
    baseUrl: "https://ew.example.com/remote/v1/blog",
    token: "ewpat_...", // PAT 请存安全存储（如编辑器 SecretStorage），禁止写入配置文件
});
await client.init(); // manifest 握手（protocol/version 不符抛错）

// 直接调用协议端点
const drafts = await client.listDrafts();
const draft = await client.createDraft({ payload: { title: "新文章", body: "正文" } });
await client.updateDraft(draft.draftId, { payload: { body: "更新" }, expectedRevision: draft.revision });
await client.promoteDraft(draft.draftId, { slug: "my-post" });

// 或使用同步引擎（五态状态机 + 本地状态目录 + 冲突三选）
const store = createSyncStateStore({ workspaceDir: "/path/to/workspace", baseUrl: "https://ew.example.com/remote/v1/blog" });
const engine = createSyncEngine({ client, store, workspaceDir: "/path/to/workspace" });
const { applied, conflicts, deletedRemote } = await engine.pull();
for (const record of conflicts) {
    await engine.resolveConflict(record, "remote"); // 或 "local" / "copy"
}
```

## 4. 错误处理

所有协议错误抛 `RemoteApiError`（保留 `status` / `code` / `details`）：

| code | status | 场景 |
|------|--------|------|
| `conflict` | 409 | 乐观锁冲突（details 含 currentRevision/currentEtag） |
| `cursor_expired` | 410 | changes feed cursor 过期（调用方全量重建） |
| `validation_failed` | 422 | 请求体校验失败 |
| `not_found` | 404 | 资源不存在 |

## 5. 文档

- 协议规范：[DEV-017 cmtx-remote 协议](https://github.com/cc01cc/cmtx-project/blob/develop/docs/i18n/zh-Hans/DEV-017-cmtx-remote-protocol.md)
- VS Code 扩展集成：[cmtx-vscode Remote Workspace](https://github.com/cc01cc/cmtx-project/blob/develop/docs/i18n/zh-Hans/vscode-extension/USR-003-remote-workspace.md)
