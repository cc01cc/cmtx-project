# CMTX 文档体系

> 定义 docs/i18n/zh-Hans/ 下各文档目录的职责边界，避免文档类型错放。

**zh-Hans 是主语言**，所有文档优先以 zh-Hans 编写和维护。en 通过同步 zh-Hans 获得，可能存在滞后。

## 文档类型

| 类型 | 路径 | frontmatter 必填字段 | 说明 |
|------|------|---------------------|------|
| API 参考 | `{pkg}/API-*.md` | `category: api`, `sidebar_group: "@cmtx/{pkg}"` | 函数签名、参数、返回值、示例 |
| 用户手册 | `{pkg}/USR-*.md` | `category: guide`, `sidebar_group: "..."` | 安装、命令参考、配置指南、故障排查 |
| 开发指南 | `DEV-*.md` | `category: dev-guide`, `sidebar_order` | 架构、构建、发布、规范 |
| 配置参考 | `CFG-*.md` | `category: config`, `sidebar_order` | 配置文件字段说明 |

> `sidebar_group` 控制 LYJ sidebar 中的分组折叠。`url_slug` 可选，不指定时用文件名作 slug。

> 以上路径均为 `docs/i18n/zh-Hans/` 下的相对路径。

## 包 vs 文档类型映射

### 有 API 参考的包（库包）

这些包暴露编程接口，供其他代码 import 调用：

- `@cmtx/core` — `core/API-*.md`
- `@cmtx/template` — `template/API-template.md`
- `@cmtx/storage` — `storage/API-storage*.md`
- `@cmtx/fpe-wasm` / `@cmtx/autocorrect-wasm` — `fpe-wasm/API-fpe-wasm.md` / `autocorrect-wasm/API-autocorrect-wasm.md`
- `@cmtx/markdown-it-presigned-url` 系列 — `markdown-it-presigned-url/API-markdown-it-plugins.md`
- `@cmtx/asset` — `asset/API-asset-*.md`
- `@cmtx/rule-engine` — `rule-engine/API-rule-engine-*.md`
- `@cmtx/ai` — `ai/API-ai.md`

### 只有用户手册的包（应用层）

这些包是终端应用，不对外暴露编程 API：

- `@cmtx/cli` — 见 `cli/USR-*` / `cli/README.md`
- `cmtx-vscode` — 见 `vscode-extension/USR-*` / `vscode-extension/README.md`
- `@cmtx/mcp-server` — 见 `mcp-server/USR-*` / `mcp-server/README.md`

## 用户手册应写的内容

应用层的 USR-* 文档应覆盖：

- [x] 安装与设置
- [x] 快速开始/使用示例
- [x] 命令参考 / 工具参考 / 命令列表
- [x] 配置指南
- [x] 故障排查
- [x] 高级用法/指南
- [ ] 源码级别的函数签名（属于 API 参考，不应写入）

## 参考

- `{pkg}/INDEX.md` — 各包的用户手册索引（cli/mcp-server/vscode-extension 适用）
- `DEV-011-api-documentation-standards.md` — API 文档编写规范
