---
title: DEV-016 -- LYJ sidebar_order 与文档编号管理
category: dev-guide
sidebar_order: 16
lang: zh-Hans
---

# DEV-016: LYJ sidebar_order 与文档编号管理

## 1. LYJ sidebar_order 分配策略

CMTX 文档在 LYJ 文档门户中通过 `sidebar_order` 决定分类首页重定向目标和 sidebar 排序。关键策略：

1. **DEV 文档**：编号即 order。`DEV-001-development_guide.md` → `sidebar_order: 1`，`DEV-002-*` → `2`，依此类推。
2. **子包 DEV 文档**（如 `cli/DEV-001-*`、`vscode-extension/DEV-001-*`）：因同属 `dev-guide` 分类且主 DEV 文档占用了 1-15，子包 DEV 必须用 `sidebar_order: 21+` 避免冲突。
3. **API 文档**：`sidebar_group` 定义组名（如 `@cmtx/core`），同组内由 `sidebar_order` 控制排序。
4. **包 README**（如 `core/README.md`）：包概览页不应作为 LYJ 的首屏内容。必须加 `skip_doc_render: true` 跳过渲染。例外：某包仅有一个 README 时保留并用 `sidebar_order: 99` 垫底。

**en skip_doc_render 同步**：zh-Hans 的 README 如果有 `skip_doc_render: true`，en 版本也必须有。反之亦然。不一致会导致 LYJ sidebar 出现跨 locale 条目，点击后路由不存在返回空白页。

违反上述策略的后果：LYJ 分类首页重定向到非预期文档、sidebar 排序混乱。

## 2. DEV 文档编号管理

删除 DEV 文档时，**不要级联重编号**。只需把编号最大的文档移到空位：

```bash
# 删除 DEV-009 后，把 DEV-015 重命名为 DEV-009（而非级联移动 DEV-010~014）
mv docs/i18n/zh-Hans/DEV-015-logging.md docs/i18n/zh-Hans/DEV-009-logging.md
sed -i 's/^title: DEV-015/title: DEV-009/' docs/i18n/zh-Hans/DEV-009-logging.md
sed -i 's/^sidebar_order: 14/sidebar_order: 9/' docs/i18n/zh-Hans/DEV-009-logging.md
# 然后批量更新所有引用 DEV-015 → DEV-009
```

理由：级联重编号需要修改 6+ 个文件的标题、sidebar_order 和所有交叉引用，且无语义收益。
