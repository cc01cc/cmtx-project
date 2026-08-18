---
title: "Remote Workspace 远程工作区"
category: guide
group: "VS Code 扩展"
sidebar_order: 3
lang: zh-Hans
---

# Remote Workspace 远程工作区

Remote Workspace 让 VS Code 直接成为内容服务端的写作客户端：浏览已发布文档、编辑服务器草稿（自动保存）、一键发布、粘贴图片直传云端。协议规范见 [DEV-017 cmtx-remote 协议](../DEV-017-cmtx-remote-protocol.md)，服务端实现见各内容平台（如 Ember Works）。

## 1. 连接远端工作区

命令面板执行 `CMTX: Remote: Connect to workspace...`：

1. 输入远端 base URL（如 `https://ew.example.com/remote/v1/blog`）
2. 输入 Personal Access Token（PAT）

PAT 存储在 VS Code SecretStorage 中，**不会写入任何配置文件或工作区文件**。连接成功后会自动执行首次拉取。

相关设置：

| 设置项 | 类型 | 默认 | 说明 |
|--------|------|------|------|
| `cmtx.remote.baseUrl` | string | `""` | 远端工作区 base URL |
| `cmtx.remote.adminUrl` | string | `""` | Admin 页面 URL，缺省推导为 `<origin>/admin` |
| `cmtx.remote.autoSave` | boolean | `true` | 编辑草稿时自动保存（防抖 PUT） |
| `cmtx.remote.autoSaveDelayMs` | number | `2000` | 自动保存防抖毫秒数（最小 500） |

断开连接：`CMTX: Remote: Disconnect`（清除本机保存的 PAT，远端数据不受影响）。

## 2. Remote Workspace 视图

Explorer 侧栏「Remote Workspace」视图分两组：

- **Documents**：远端已发布文档（只读浏览），点击拉取到本地 `<工作区>/<slug>.md`
- **Drafts**：服务器草稿工作区，点击打开本地副本编辑，导航栏 `+` 新建草稿

每个节点标注同步状态图标：

| 图标 | 状态 | 含义 |
|------|------|------|
| ✓ | 已同步 | 本地与远端一致 |
| ↑ | 本地领先 | 本地有未推送改动 |
| ↓ | 远端更新 | 远端有新版本待拉取 |
| ⚠ | 冲突 | 双端均已修改，需手动解决 |
| 🗑 | 远端已删 | 远端已删除（本地文件保留） |

状态栏显示整体同步状态，点击可手动拉取（`CMTX: Remote: Pull changes`）。

## 3. 编辑与自动保存

打开草稿后正常编辑 Markdown（frontmatter 即文章元数据：title/tags/categories/visibility 等）。停止输入约 2 秒后自动保存到服务器草稿（乐观锁）。

手动拉取远端变更：`CMTX: Remote: Pull changes`。远端已删除的文档，本地文件会移入 `.cmtx/trash/`（绝不静默删除）。

## 4. 冲突解决

同一草稿/文档在双端同时修改会产生冲突。冲突时弹出三选：

- **用远端**：放弃本地改动，应用远端版本
- **本地强推**：以本地内容重建草稿覆盖远端
- **存冲突副本**：本地改动另存为 `*.conflict-<时间戳>.md`，同时应用远端版本

选择前可点击「查看 diff…」对照本地与远端差异。

## 5. 发布草稿

树中右键草稿 → `CMTX: Remote: Publish draft`：

- **编辑已有文章的草稿**：直接发布；若文章在编辑期间被他人修改（409），引导重拉文章后重新编辑
- **全新草稿**：提示输入 slug（英文标题自动生成建议值；中文标题需手动输入）

发布成功后服务端自动清理草稿，本地工作文件移入回收站。

## 6. 图片粘贴上传

在草稿文件中直接 Ctrl+V 粘贴剪贴板图片：自动上传到服务端图片库并插入图片引用（形如 `![描述](https://example.com/media/xxx.webp)`）。支持 PNG/JPEG/GIF/WebP/SVG，相同内容自动去重。

## 7. 在 Admin 中打开

树节点右键 → `CMTX: Remote: Open in Admin`：在浏览器中打开对应 Admin 页面（文章编辑页 / 文章列表），便于执行发布后的站点部署等操作。

## 8. 本地状态目录

同步状态与 base 副本存储在 `<工作区>/.cmtx/remote/<scope>/`（scope 为 base URL 哈希，多远端共存互不干扰）：

- `state.json`：资源 etag/revision/cursor
- `base/`：上次同步点内容副本（三方合并基准）
- `workspace/drafts/`：草稿本地工作文件
- `conflicts/`：冲突 diff 临时文件

该目录建议加入 `.gitignore`。
