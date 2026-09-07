# CMTX 文档目录规范

## 文档存放规则

所有文档文件必须放在 `docs/i18n/` 目录下，禁止直接放在 `docs/` 根目录。

**zh-Hans 是主语言**，所有文档优先以 zh-Hans 编写和维护。en 及其他语言的文档通过同步 zh-Hans 获得，可能存在滞后。

`docs/` 根目录仅允许存放目录结构文件：

| 条目 | 来源 | 说明 |
|------|------|------|
| `AGENTS.md` | 手动维护 | 本文档，目录规范说明 |
| `INDEX.md` | 手动维护（PLAN-249 M1 治理骨架） | 根级总索引：文件清单、类型、状态、canonical 归属、真相源 |
| `i18n/` | 手动维护 | 多语言文档（zh-Hans, en） |

## 目录结构

```
docs/
├── AGENTS.md        # 本文档
├── INDEX.md         # 根级总索引（M1 治理骨架，手动维护）
├── i18n/            # 多语言文档
│   ├── zh-Hans/     # 主语言（所有内容的源）
│   │   ├── AGENTS.md
│   │   ├── CONTRIBUTING.md   # 贡献指南
│   │   ├── README.md
│   │   ├── DEV-*.md              # 开发指南
│   │   ├── CFG-001-*.md          # 配置参考
│   │   ├── core/
│   │   │   ├── README.md         # 包介绍
│   │   │   ├── API-*.md          # API 参考
│   │   │   └── ...
│   │   ├── cli/
│   │   │   ├── README.md
│   │   │   ├── INDEX.md
│   │   │   ├── USR-*.md          # 用户手册
│   │   │   └── DEV-*.md          # 包级开发指南
│   │   └── ...                   # 其他包同构
│   └── en/                       # 同步自 zh-Hans（不含 README.md，英文版已在项目根目录）
└── typedoc/         # pnpm run docs 自动生成，不应手动编辑
```

## 文档编号

DEV 文档使用 `DEV-NNN-slug.md` 格式，编号在所有 `i18n/` 子目录中统一管理。

| 编号 | 文件 | 说明 |
|------|------|------|
| DEV-001 | `DEV-001-development_guide.md` | 开发指南 |
| DEV-002 | `DEV-002-esm-cjs-wasm-bundling-guide.md` | ESM/CJS/WASM 打包 |
| DEV-003 | `DEV-003-ali-oss-pnpm-patch-guide.md` | OSS pnpm patch |
| DEV-004 | `DEV-004-application-layer-feature-comparison.md` | 应用层对比 |
| DEV-005 | `DEV-005-publish-validation.md` | 发布验证 |
| DEV-006 | `DEV-006-publish_guide.md` | 发布指南 |
| DEV-007 | `DEV-007-lint-warning-fix-guide.md` | Lint 修复 |
| DEV-008 | `DEV-008-changelog_guide.md` | Changelog |
| DEV-009 | `DEV-009-changesets_guide.md` | Changesets |
| DEV-010 | `DEV-010-documentation-layout-and-frontmatter.md` | 文档布局 |
| DEV-011 | `DEV-011-api-documentation-standards.md` | API 文档标准 |
| DEV-012 | `DEV-012-known-issues.md` | 已知问题 |
| DEV-013 | `DEV-013-api-conventions.md` | API 设计规范 |
| DEV-014 | `DEV-014-testing-strategy.md` | 测试策略与覆盖率标准 |
| DEV-015 | `DEV-015-logging.md` | 日志系统（原 DEV-012-logging） |
| DEV-016 | `DEV-016-lyj-sidebar-order.md` | LYJ sidebar_order 与文档编号管理 |

## 其他文档

| 类别 | 位置 | 来源 |
|------|------|------|
| 贡献指南 | `docs/i18n/zh-Hans/CONTRIBUTING.md` | 手动维护 |
| API 参考 | `docs/i18n/zh-Hans/{pkg}/API-*.md` | 手动维护 |
| 用户手册 | `docs/i18n/zh-Hans/{pkg}/USR-*.md` | 手动维护 |
| 包 README | `packages/{pkg}/README.md` → symlink → `docs/i18n/zh-Hans/{pkg}/README.md` | 脚本维护 |
| 包级 DEV 指南 | `docs/i18n/zh-Hans/{pkg}/DEV-*.md` | 手动维护 |
| 架构决策记录 | `internal/adr/` | 手动维护 |
| SPRINT 文档 | `SPRINTS/SPRINT-NNN-desc/` | 手动维护 |
| TypeDoc | `docs/typedoc/` | `pnpm run docs` |

## 禁止行为

- `[FAIL]` 禁止在 `docs/` 根目录直接放置 `.md` 文件（`AGENTS.md`、`INDEX.md` 除外）
- `[FAIL]` 禁止手动编辑 `docs/typedoc/` 目录下的文件
- `[FAIL]` 禁止在 `docs/` 根目录创建新目录（除非与 `i18n/` 同级的新语言文档集）
- `[FAIL]` 禁止文档内部链接逃逸出 `docs/` 目录（所有链接必须解析到 `docs/` 下的文件）
