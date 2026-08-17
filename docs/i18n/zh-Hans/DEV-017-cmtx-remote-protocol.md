---
title: DEV-017 -- CMTX Remote Workspace Protocol
category: dev-guide
sidebar_order: 17
lang: zh-Hans
---

# DEV-017: CMTX Remote Workspace Protocol

> 定义 CMTX Remote Workspace Protocol（协议名 `cmtx-remote`，版本 1）：Markdown 文档工作区在客户端（编辑器插件 / CLI）与内容服务端之间的同步契约。任何内容服务端实现本规范即可接入 CMTX 客户端生态。

## 1. 概述与范围

### 1.1. 目标

- 文档的拉取、创建草稿、编辑、改名、回收
- 乐观并发控制与冲突检测
- 增量变更同步（delta feed）与轻量变更通知
- 图片上传并获得可插入 Markdown 的 URL
- 能力发现，服务端按需声明可选特性
- 客户端库与 UI 零服务端实现耦合（本协议是接口契约，不是依赖）

### 1.2. 非目标（v1 明确排除）

- 发布 / 部署 / 构建链路（服务端内部管理）
- 物理删除（仅软删 / 回收语义）
- 实时协同编辑（CRDT / OT）、多人同时编辑字符级合并
- 评论、友链、站点配置等业务资源的远程化

### 1.3. 资源分层

```text
写作入口（任意客户端，同一模型）
        │
        ▼
   drafts 资源（工作区草稿：draftId / owner / site / targetPostSlug? / payload / revision）
        │  显式 promote（发布动作）
        ▼
   documents 资源（已发布文章：slug 标识，v1 只读）
```

所有内容写入经 drafts；documents 为只读的发布结果层。编辑已有文章 = 创建指向该文章的草稿，promote 时更新文章。

## 2. 核心约定

| # | 约定 | 说明 |
|---|------|------|
| D1 | 文档标识 = slug（字符串） | 禁止数字 id；slug 全局唯一且跨端稳定 |
| D2 | 版本 = revision（每资源单调递增整数） | ETag 格式 `"r<revision>-<hash8>"`，客户端视为不透明字符串 |
| D3 | documents 读取 = 整文件 raw text（含 frontmatter） | 服务端不得要求客户端做 YAML 序列化往返；metadata 仅为只读投影。drafts 写入用结构化 payload，promote 时服务端组装 frontmatter |
| D4 | 并发控制 = `If-Match` / `If-None-Match` | 冲突返回 409 + `details` 含 `currentRevision` / `currentEtag` |
| D5 | 增量同步 = changes feed（全局单调 cursor） | cursor 为专用事件表自增序号，禁止复用文档 id |
| D6 | 草稿 = 独立 drafts 资源 | 多客户端共享同一草稿基建；草稿层天然隔离编辑稿与线上稿 |
| D7 | documents 只读 | 全部写入经 drafts + promote，单一写路径 |
| D8 | 变更事件携带 `origin`（客户端 id） | 客户端忽略自己产生的变更，避免推送回显 |
| D9 | 错误体机器可读 | `{ error: { code, message, details? } }`，code 为枚举 |
| D10 | 多站点 = 一 base URL 一文档空间 | 多站点服务端按空间独立挂载协议路径，每空间独立 manifest |
| D11 | slug 生成属客户端自由 | 协议仅约定 slug 格式与校验（服务端校验）；新建草稿可不带 slug，promote 缺失时返回 422 |

## 3. 发现与认证

### 3.1. Manifest

发现路径固定为 `{base}/.well-known/cmtx-remote`：

```json
{
  "protocol": "cmtx-remote",
  "version": 1,
  "capabilities": ["revisions", "rename", "trash", "images", "changes", "events-sse"],
  "endpoints": {
    "documents": "{documents}",
    "drafts": "{drafts}",
    "changes": "{changes}",
    "images": "{images}",
    "events": "{events}"
  },
  "limits": { "maxContentBytes": 1048576, "maxPayloadBytes": 2097152, "maxImageBytes": 20971520 },
  "server": { "name": "example-server", "version": "1.0.0" }
}
```

- `drafts` 为 v1 必备能力，缺失即协议实现不完整。
- 其余 capability 全集：`revisions` / `rename` / `trash` / `images` / `changes` / `events-sse`；缺失时客户端对应功能降级（隐藏 UI 或退化为全量轮询）。
- `endpoints` 为相对 base URL 的路径，客户端以 manifest 返回为准（允许服务端自定义挂载点）。
- 未来占位 capability（v1 不实现）：`comments-read`、`search`。

### 3.2. 认证

- 所有端点（公开读端点除外，由服务端决定）要求 `Authorization: Bearer <token>`。
- token 形态与 scope（如文档写、图片上传）由服务端签发时限定，协议不定义权限模型。
- 仅 `GET {events}`（SSE）允许 `?access_token=<>` query 传参（EventSource 无法设置 header）；服务端日志必须脱敏 query。
- 客户端应将 token 存入安全存储（如编辑器 SecretStorage），禁止写入工作区配置文件。

## 4. 数据模型

### 4.1. Document

```json
{
  "slug": "example-article",
  "revision": 12,
  "etag": "\"r12-a1b2c3d4\"",
  "updatedAt": "2026-08-17T15:00:00.000Z",
  "content": "---\ntitle: 示例\ndate: 2026-08-17\n---\n\n# 正文",
  "contentType": "text/markdown; charset=utf-8",
  "metadata": {
    "title": "示例",
    "date": "2026-08-17",
    "status": "published",
    "tags": ["example"],
    "categories": ["技术"]
  }
}
```

- `content` = 完整 `.md` 文件内容（UTF-8），含 frontmatter，是 documents 层唯一内容表示。
- `metadata` = 服务端解析 frontmatter 的只读投影，供列表展示与过滤；客户端修改元数据 = 编辑草稿 payload（见下）。
- 时间字段一律 ISO 8601 UTC（带 `Z` 后缀）。
- 未知顶层字段客户端必须忽略（向前兼容）。

### 4.2. Draft

```json
{
  "draftId": "d_01J...",
  "site": "blog",
  "ownerAccountId": 1,
  "targetPostSlug": "example-article",
  "revision": 3,
  "etag": "\"r3-9f2c11ab\"",
  "updatedAt": "2026-08-17T15:00:00.000Z",
  "payload": {
    "title": "示例",
    "date": "2026-08-17",
    "status": "draft",
    "visibility": "public",
    "tags": ["example"],
    "categories": ["技术"],
    "body": "# 正文（完整 Markdown body，不含 frontmatter）"
  }
}
```

- `targetPostSlug` 为 null = 新建草稿（尚无文章）；非 null = 编辑已有文章。
- 服务端内部以稳定标识关联草稿与目标文章（不受文章改名影响）；`targetPostSlug` 是协议对外呈现，实现必须在读取草稿时返回文章的**当前** slug。
- `payload` 为结构化字段（服务端定义字段白名单），`payload.body` 为完整正文；frontmatter 由服务端在 promote 时从 payload 组装。
- 草稿所有权与访问控制（如管理员全量可见、普通作者仅可见本人草稿）由服务端执行，协议不重复定义。
- `site` 字段用于多站点上下文（单站点服务端可固定缺省值）。

## 5. 端点规范

下文 `{documents}`、`{drafts}`、`{changes}`、`{images}`、`{events}` 均指 manifest `endpoints` 中的路径。

### 5.1. documents（只读）

#### GET {documents}

```text
GET {documents}?cursor=<c>&limit=<n>&status=<s>&updatedSince=<iso>&q=<text>
```

响应：

```json
{
  "data": [
    { "slug": "example-article", "revision": 12, "etag": "\"r12-...\"", "updatedAt": "...", "metadata": { "title": "示例", "status": "published" } }
  ],
  "nextCursor": "882",
  "hasMore": false
}
```

- 列表项不含 `content`。
- `limit` 上限 100；`cursor` 不透明（服务端定义格式）。
- `q` 匹配语义由服务端定义（建议 slug + title）。

#### GET {documents}/{slug}

```text
→ 200 Document（含 content）
  ETag: "r12-a1b2c3d4"
→ 404 { "error": { "code": "not_found" } }
```

ETag 同时出现在 header 与 body，客户端任选其一。

### 5.2. drafts

#### POST {drafts} — 创建草稿

```text
Body: { "site": "blog", "targetPostSlug": null | "example-article", "payload": {...}, "origin": "client-id" }
→ 201 { "draftId": "d_...", "revision": 1, "etag": "\"r1-...\"", "updatedAt": "..." }
→ 422 validation_failed（payload 字段非法）
→ 413 payload_too_large
```

#### GET {drafts} — 草稿列表

```text
GET {drafts}?site=<s>&owner=<id>&cursor=<c>&limit=<n>
→ { "data": [Draft（可不含 payload 全文）], "nextCursor": "...", "hasMore": false }
```

可见范围由服务端权限模型执行。

#### GET {drafts}/{draftId}

```text
→ 200 Draft（含 payload 全文）
→ 404 not_found
```

#### PUT {drafts}/{draftId} — 更新草稿（乐观锁）

```text
If-Match: "r2-..."    ← 必填
Body: { "payload": {...}, "origin": "client-id", "message": "可选备注" }
→ 200 { "revision": 3, "etag": "\"r3-...\"", "updatedAt": "..." }
→ 409 conflict          details: { "currentRevision": 4, "currentEtag": "\"r4-...\"" }
→ 412 precondition_required（缺 If-Match）
→ 422 validation_failed（details.issues 字段级明细）
→ 413 payload_too_large
```

#### DELETE {drafts}/{draftId} — 作废草稿

```text
→ 200 { "draftId": "d_...", "deleted": true }
```

草稿是工作态数据，不进回收站；服务端可按自身策略决定保留窗口。

#### POST {drafts}/{draftId}/promote — 晋升发布

```text
If-Match: "r12-a1b2c3d4"          ← 建草稿/读文章时获得的文章 ETag；新建草稿不带
Body: { "slug": "new-article" }   ← 仅新建草稿且服务端无法推导 slug 时需要；由客户端生成（自由策略）
→ 200 { "slug": "example-article", "revision": 13 }   ← 文章层 revision
→ 409 conflict       ← 目标文章在草稿期间被他人修改（If-Match 不符，details 含文章当前 revision/etag）；
                        或文章已在回收站（details 含 "articleStatus": "trashed"；服务端不自动恢复，
                        客户端提示先在回收站恢复文章再重试）
→ 422 validation_failed ← 新建草稿缺 slug（客户端按 D11 生成后重试）
```

promote 语义：新建草稿 → 创建文章；编辑草稿 → 更新文章。promote 成功即草稿使命完成，**服务端默认清理该草稿**；继续微调需新建草稿（与客户端侧「保存文章即清理草稿」语义对齐，避免残留草稿）。

### 5.3. 文章管理

#### POST {documents}/{slug}/rename（capability: rename）

```text
If-Match: "r12-..."
Body: { "newSlug": "example-v2" }
→ 200 { "slug": "example-v2", "oldSlug": "example-article", "revision": 13, "etag": "\"...\"" }
→ 409 rename_not_allowed（服务端策略拒绝，如已发布文章禁止改名）
→ 409 slug_exists
```

#### DELETE {documents}/{slug}（capability: trash）

```text
If-Match: "r12-..."
→ 200 { "slug": "example-article", "trashed": true }
```

协议语义 = 软删（回收站，服务端保证可恢复）；物理删除不属于协议。changes feed 产生 `deleted` 事件。

#### GET {documents}/{slug}/revisions（capability: revisions）

```text
→ { "data": [{ "revision": 12, "createdAt": "...", "message": "...", "size": 4021 }], "nextCursor": "...", "hasMore": false }
```

#### GET {documents}/{slug}/revisions/{rev}

```text
→ 200 { "slug": "...", "revision": 11, "content": "...", "createdAt": "..." }
```

只读。恢复 = 客户端读取旧版本内容后创建草稿再 promote（前进式），协议不设 restore 端点。

### 5.4. changes（capability: changes）

```text
GET {changes}?cursor=<c>&limit=<n>
```

响应：

```json
{
  "entries": [
    { "resource": "document", "slug": "example-article", "type": "upserted", "revision": 13, "etag": "\"r13-...\"", "updatedAt": "...", "origin": "admin" },
    { "resource": "draft", "draftId": "d_...", "type": "upserted", "revision": 4, "updatedAt": "...", "origin": "client-a" },
    { "resource": "document", "slug": "removed-article", "type": "deleted", "updatedAt": "..." },
    { "resource": "draft", "draftId": "d_...", "type": "deleted", "updatedAt": "..." },
    { "resource": "document", "slug": "example-article", "type": "promoted", "revision": 13, "updatedAt": "..." }
  ],
  "nextCursor": "884",
  "hasMore": false
}
```

- `type` 枚举：`upserted` / `deleted` / `promoted`。
- cursor 过期 → `410 cursor_expired`，客户端丢弃本地 cursor 走全量重建。
- 服务端可折叠同一资源的多次连续变更（仅保留最新）。
- 建议服务端保留窗口 ≥ 最近 5000 条或 30 天。

### 5.5. images（capability: images）

```text
POST {images}
Content-Type: multipart/form-data（field: file）
→ 201 { "hash": "a3f9c1e2", "url": "https://cdn.example.com/a3f9c1e2.webp", "mime": "image/webp", "width": 1200, "height": 800, "size": 102400, "deduplicated": false }
→ 200 同上响应 + "deduplicated": true（去重命中，同一文件已存在）
→ 422 unsupported_media_type（服务端策略拒绝的文件类型）
→ 413 payload_too_large
```

- `url` 必须是最终可插入 Markdown 的公开 URL。服务端内部若分「上传」与「发布」两步，本端点负责一步到位。
- 响应可包含 `previewUrl`（可选，低清缩略图）。

### 5.6. events（capability: events-sse）

```text
GET {events}
Content-Type: text/event-stream
```

事件：

```text
event: document.upserted
data: {"slug":"example-article","revision":13,"origin":"admin"}

event: document.deleted
data: {"slug":"removed-article"}

event: draft.upserted
data: {"draftId":"d_...","revision":4,"origin":"client-a"}

event: draft.deleted
data: {"draftId":"d_..."}
```

仅轻通知，不含内容；客户端收到后经 changes feed 正式拉取。允许按 `origin` 过滤自己产生的事件（服务端或客户端执行均可）。

## 6. 错误模型

所有错误响应统一格式：

```json
{ "error": { "code": "conflict", "message": "Document modified remotely", "details": { } } }
```

| code | HTTP | 说明 |
|------|------|------|
| `unauthorized` | 401 | 未认证或 token 无效 |
| `forbidden` | 403 | 权限不足 |
| `not_found` | 404 | 资源不存在 |
| `conflict` | 409 | 版本冲突（details 含 currentRevision/currentEtag） |
| `slug_exists` | 409 | slug 已存在 |
| `rename_not_allowed` | 409 | 服务端策略拒绝改名 |
| `precondition_required` | 412 | 缺少 If-Match |
| `payload_too_large` | 413 | 超过 manifest limits |
| `validation_failed` | 422 | 校验失败（details.issues 字段级明细） |
| `unsupported_media_type` | 422 | 图片类型被拒绝 |
| `cursor_expired` | 410 | changes cursor 过期，需全量重建 |
| `rate_limited` | 429 | 限流（必须携带 `Retry-After` header） |
| `internal` | 500 | 服务端内部错误 |

客户端遇到未知 code 应按 `internal` 处理。

## 7. 客户端同步参考实现

参考客户端库（`@cmtx/remote`）与编辑器集成必须遵循的状态模型：

### 7.1. 状态目录

```text
<workspace>/.cmtx/remote/<scope>/     ← gitignored；scope = base URL hash
├── state.json                        ← { "documents": { "<slug>": { "localPath", "etag", "revision", "syncedAt" } },
│                                          "drafts": { "<draftId>": { "localPath", "etag", "revision", "syncedAt" } },
│                                          "cursor": "884" }
└── base/                             ← 上次同步点的内容副本（三方合并的 base）
```

### 7.2. 双资源同步

- `documents` 组：读取同步（拉取/浏览文章）；变更只经 changes feed 感知。
- `drafts` 组：写入工作区，本地编辑 ↔ 服务器草稿双向同步；自动保存 = debounce 后 `PUT {drafts}/{draftId}`；发布 = 显式 `POST {drafts}/{draftId}/promote`。

### 7.3. 五态状态机

```text
synced ──本地编辑──▶ local-ahead ──PUT 200──▶ synced
  ▲                    │
  │                    └──PUT 409──▶ conflict ──三方合并/用户三选──▶ 重新 PUT
  └──changes 有更新──▶ remote-ahead ──拉取写入──▶ synced
                       （本地有改动时直接进 conflict）
deleted-remote：feed 收到 deleted 事件
```

- `deleted-remote`（documents）：本地文件移入 `.cmtx/trash/`，**绝不静默删除**。
- `deleted-remote`（drafts）：若本地有未推送编辑，必须提示用户，不得静默丢弃。
- 冲突解决：base + 本地 + 远端做 diff3 三方合并；无法自动合并时用户三选（用远端 / 本地强推 / 存冲突副本）。强推 = 重新 GET 拿最新 etag 后 PUT。
- promote 冲突（409，文章被他人改过）：重拉文章后重新编辑，或用户确认强推。

### 7.4. 推送回显过滤

客户端 PUT/POST 时携带稳定 `origin`（如 `vscode-<machine>`）；changes feed 与 SSE 事件中 `origin` 等于自身的条目直接忽略。

## 8. 兼容性与版本规则

1. 客户端启动时校验 manifest：`protocol === "cmtx-remote"` 且 `version` 主版本匹配；不匹配拒绝连接并提示升级。
2. 未知 capability 忽略；未知 JSON 字段忽略；未知 error code 按 `internal` 处理（向前兼容三原则）。
3. 破坏性变更 → `version: 2`，服务端并行挂载 v1 至少一个弃用周期。
4. 服务端实现自由：存储介质（DB / 文件 / git）、权限模型、回收站保留策略、drafts 保留窗口均为内部细节，协议不约束。
5. 多站点服务端按空间独立挂载（每空间完整协议路径 + 独立 manifest）；可另提供非协议的便利端点（如 `GET /remote/sites` 列出全部空间挂载点），不在本规范约束内。

## 9. 安全要求

- 生产部署必须 TLS；客户端对 `http://` 仅允许 localhost。
- token 存客户端安全存储，禁止写入工作区文件或版本库。
- 服务端建议对写入端点限流（429 语义见 §6）。
- SSE 端点 query 传参的 token 不得出现在服务端访问日志中。
- slug 校验在服务端执行（建议格式：`^[a-z0-9][a-z0-9-]*$`），防御路径穿越。
