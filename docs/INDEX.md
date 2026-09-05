# CMTX 文档总索引（PLAN-249 M1 治理骨架）

> 基线：`A01-cmtx @ aa52bedeb1ec91a7e1931c4107d76db0bcd774ac`（2026-09-05，M0 时工作树 clean）。
> 本索引覆盖 `docs/` 下全部受控 Markdown（129 个：zh-Hans 65 + en 63 + `AGENTS.md`）。
> 内容正确性以各 canonical 文档与源码真相源为准；本索引只管归属与状态，不管事实对错。
> P0 内容修复见 `plans/PLAN-251-CMTX-docs-trust-recovery.md`。

## 状态标记（M1.5，全项目统一写法）

| 标记 | 含义 | 要求 |
|------|------|------|
| `current` | 与当前源码/配置一致，可直接按此操作 | 每次改动源码公共面后同步复核 |
| `history` | 历史设计/已废弃方案说明，不可按当前实现使用 | 必须显式标注“不可按当前实现使用” |
| `planned` | 已规划未实现 | 不得写成已实现 |
| `pending` | 事实待核对（本索引默认状态，M2/M3 逐项消除） | 不得当作 `current` 引用 |
| `deprecated` | 已废弃，保留只为兼容旧链接 | 必须指向替代文档 |

## 职责边界（M1.2）

- `README.md`（根/包级）：定位 + 安装 + 最小示例；完整 API 分流到 `API-*`，完整流程分流到 `USR-*`/`DEV-*`。
- `API-*.md`：手写 API 解释层；权威是各包 `src/index.ts` + `package.json.exports`。
- `USR-*.md`：用户手册（当前命令/工具/流程）。
- `DEV-*.md`：开发指南；根级 DEV 为跨包主题，包级 DEV 为包内主题。
- `CFG-*.md`：配置参考；权威是 `ConfigLoader` + 配置模板。
- `typedoc/`：可重建生成物，不手工编辑，不作为真相源。

## 编号策略（M1.3）

- 现有 `DEV-NNN` 编号全部保留，不做级联改号（`DEV-015` 空缺是历史改名遗留，不填空创建伪文档）。
- `DEV-015-logging.md` 不存在是**事实**：日志文档为 `DEV-009-logging.md`；`docs/AGENTS.md` 中的旧编号行由 PLAN-251 任务 3.3 修正。
- 新增编号按 `max(NNN)+1` 递增。

## 包级文档（zh-Hans 为源，en 为同步译文）

| 包目录 | zh 文件数 | en 文件数 | canonical 归属 | 源码真相源 | 状态 |
|--------|-----------|-----------|----------------|------------|------|
| `ai/` | 2 | 2 | 包 README + `API-ai.md` | `packages/ai/src/index.ts` | pending（M2/M3） |
| `asset/` | 3 | 3 | 包 README + `API-asset-*` | `packages/asset/src/index.ts`、`src/pack/` | pending（P0：已删除 API，见 PLAN-251 2.2） |
| `autocorrect-wasm/` | 2 | 2 | 包 README + API | `packages/autocorrect-wasm/src/index.ts` | pending |
| `cli/` | 7 | 7 | `README` + `USR-001~004` + `DEV-001` + `INDEX` | `packages/cli/src/cli.ts`、commands | pending（P0：旧命令层级，见 PLAN-251 2.4） |
| `core/` | 4 | 4 | 包 README + `API-image/metadata/utils` | `packages/core/src/index.ts` | pending（P0：未导出符号，见 PLAN-251 2.1） |
| `fpe-wasm/` | 2 | 2 | 包 README + API | `packages/fpe-wasm/src/index.ts` | pending |
| `markdown-it-presigned-url/` | 2 | 2 | 包 README + API | 对应包 `src/index.ts` | pending |
| `markdown-it-presigned-url-adapter-nodejs/` | 1 | 1 | 包 README | 对应包 `src/index.ts` | pending |
| `mcp-server/` | 6 | 6 | `README` + `USR-001~004` + `INDEX` | `packages/mcp-server/src/server.ts` | pending（P0：错误 bin 示例，见 PLAN-251 3.4） |
| `rule-engine/` | 3 | 3 | 包 README + `API-rule-engine-*` | `packages/rule-engine/src/index.ts` | pending（P0：入口冲突，见 PLAN-251 2.3） |
| `storage/` | 3 | 3 | 包 README + `API-storage*` | `packages/storage/src/index.ts` | pending |
| `template/` | 2 | 2 | 包 README + API | `packages/template/src/index.ts` | pending |
| `vscode-extension/` | 9 | 9 | `README` + `USR-001/002` + `DEV-001~004/006` + `INDEX` | extension `package.json`、commands/views | pending（P0：Remote 历史边界 + 错误打包脚本，见 PLAN-251 2.7/3.5） |

## 根级文档

zh-Hans（19 个，含源）：`AGENTS.md`、`CONTRIBUTING.md`、`README.md`、`CFG-001-configuration-reference.md`、
`DEV-001-development_guide.md`、`DEV-002-esm-cjs-wasm-bundling-guide.md`、`DEV-003-ali-oss-pnpm-patch-guide.md`、
`DEV-004-application-layer-feature-comparison.md`（P0：功能矩阵待重建）、`DEV-005-publish-validation.md`、
`DEV-006-publish_guide.md`、`DEV-007-lint-warning-fix-guide.md`、`DEV-008-changelog_guide.md`、
`DEV-009-logging.md`、`DEV-010-documentation-layout-and-frontmatter.md`、`DEV-011-api-documentation-standards.md`、
`DEV-012-known-issues.md`、`DEV-013-api-conventions.md`、`DEV-014-testing-strategy.md`、
`DEV-016-lyj-sidebar-order.md`。

en（17 个）：与 zh-Hans 配对，**缺** `README.md`（英文版在项目根目录，按既有规则有意缺失）、**缺** `DEV-016`（待 PLAN-251 任务 3.4 确认是未翻译还是有意缺失）。

## 状态同步（PLAN-251）

- M2（P0 可信度恢复）✅ 已完成（2026-09-05）：core/asset/rule-engine README、CLI 命令参考、配置模板、DEV-004 矩阵、VS Code AGENTS。
- M3（体系收口）进行中：TypeDoc entry points、API 同步脚本、frontmatter/链接/翻译状态、发布命令、DEV-007 清单。
