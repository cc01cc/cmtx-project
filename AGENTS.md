# CMTX Monorepo Project

CMTX is a pnpm workspace monorepo for Markdown document processing and image management.

## Tech Stack

- **TypeScript** ^6.0 — strict mode, NodeNext module resolution
- **pnpm** 10.29.3 — package manager (MUST use, NOT npm)
- **Vitest** ^4.1 — testing framework
- **Oxlint** ^1.69 — code quality checking
- **Oxfmt** ^0.54.0 — code formatting
- **tsdown** ^0.22 — build tool (all packages)

Code style: [CONTRIBUTING.md](docs/i18n/zh-Hans/CONTRIBUTING.md#代码风格) | API design: [DEV-013](docs/i18n/zh-Hans/DEV-013-api-conventions.md)

## Setup

```bash
git clone https://github.com/cc01cc/cmtx-project.git
cd cmtx-project
pnpm install     # Install all workspace dependencies
pnpm build       # Build all packages (validates dist files)
```

## Commands

### File-Scoped (Preferred — Fast Feedback)

- Typecheck a package: `pnpm -F @cmtx/<name> typecheck`
- Typecheck package tests: `pnpm -F @cmtx/<name> exec tsc --noEmit -p tsconfig.test.json`
- Lint single file: `oxlint packages/<pkg>/src/<file>.ts`
- Test single file: `pnpm -F @cmtx/<name> exec vitest run tests/<file>.test.ts`

### Full Suite

```bash
pnpm build                    # Build all packages + validate dist files
pnpm test                     # Run all tests
pnpm lint                     # oxlint + oxfmt + typecheck
pnpm run lint:fix             # Auto-fix code style issues
pnpm run docs                 # Generate TypeDoc API docs
pnpm run docs:sync            # Check API docs sync status against source
```

### Per-Package

```bash
pnpm -F @cmtx/core build
pnpm -F @cmtx/core test
pnpm -F @cmtx/core typecheck
```

### Release

```bash
pnpm run release:version          # Version bumps + changelog generation via changesets
pnpm run release:publish          # Publish to npm + git push --follow-tags
pnpm run release:all              # version + publish in one step
pnpm run prepublish:validate      # Build + test + typecheck before publish
```

### E2E Tests

CLI E2E tests run via vitest as child processes:

```bash
# Run CLI E2E tests (requires dist/cli.mjs)
pnpm build
pnpm -F @cmtx/cli exec vitest run tests/e2e/

# Disable E2E tests (skip all describe.runIf(CMTX_E2E))
CMTX_E2E=false pnpm -F @cmtx/cli exec vitest run tests/e2e/

# Run MCP Server E2E tests (subprocess JSON-RPC STDIO)
pnpm -F @cmtx/mcp-server exec vitest run tests/e2e/

# Run VS Code extension integration tests
cd packages/vscode-extension && node out/test/runTest.js
```

## Architecture

1. **Foundation** (`@cmtx/core`, `@cmtx/template`, `@cmtx/storage`, `@cmtx/fpe-wasm`, `@cmtx/autocorrect-wasm`)
2. **Tooling** (`@cmtx/markdown-it-presigned-url`, `@cmtx/markdown-it-presigned-url-adapter-nodejs`)
3. **Orchestration** (`@cmtx/asset` — 含 `pack` Bundle 打包 `validateBundle/inspectBundle`)
4. **Processing** (`@cmtx/rule-engine`)
5. **AI** (`@cmtx/ai`)
6. **Application** (`@cmtx/cli` — 含 `bundle pack|upload`、对外 `uploadBundle` 经 `@cmtx/storage`, `cmtx-vscode`)

See [DEV-004](docs/i18n/zh-Hans/DEV-004-application-layer-feature-comparison.md) for feature comparison.

## CJS/ESM 导出策略

- **底层库**（core, asset, storage, rule-engine 等）：**CJS + ESM 双导出**，因 VS Code 插件仅支持 CJS
- **应用层**（cli, mcp-server）：**仅 ESM 导出**，作为命令行工具不需要 CJS
- 原则：库包双导出兼容性优先，工具包 ESM-only 简化维护

## Sub-package AGENTS.md Index

Each package has its own AGENTS.md:

- [docs/AGENTS.md](docs/AGENTS.md) — Directory layout, DEV numbering
- [i18n/zh-Hans/AGENTS.md](docs/i18n/zh-Hans/AGENTS.md) — API ref vs user manual
- Packages: `core` | `storage` | `template` | `fpe-wasm` | `autocorrect-wasm` | `asset` | `rule-engine` | `cli` | `vscode-extension` | `markdown-it-presigned-url` | `markdown-it-presigned-url-adapter-nodejs`
- No AGENTS.md: `mcp-server` (3 src files), `ai` (Vercel AI SDK)

## Test Naming Convention

MCP server `tests/integration/` 目录于 2026-06-17 重命名为 `tests/e2e/`。这些测试通过子进程 spawn + JSON-RPC STDIO 协议测试，实质为 E2E（完整管线验证），非集成测试（适配器级验证）。详见 `DEV-014 §3.3.1`。

## Known Issues

**vscode-extension 构建：ali-oss `THeaderEncoding`** — 通过 pnpm patch 修复；若因 proxy-agent 版本分歧出现未 patched 副本导致 `MISSING_EXPORT`，运行 `pnpm install` 重排 store 解决。

## Skills

本项目特有的 Agent Skills 位于 `.agents/skills/`（开放标准位置，兼容工具在本项目根下自动发现）。具体清单见 `.agents/skills/AGENTS.md`（目录级索引：名称/用途/路径）；one 根会话按 one/AGENTS.md「Skills 体系」节导航协议使用。

## Permissions

### Allowed Without Prompting

- Read any source file, docs, or AGENTS.md
- Run file-scoped typecheck/lint/test
- Search codebase

### Require Approval

- Package installation, removal, or version bump
- Git commit/push/branch/checkout
- File deletion or rename
- Full CI suite
- WASM builds (fpe-wasm / autocorrect-wasm)
- VS Code extension packaging or publish

## Branch & Release

- `develop` — 日常开发分支
- `main` — 公开发布分支
- 版本管理通过 `@changesets/cli` 自动完成（`pnpm run release:all`）
- **版本约束**: 所有包必须保持在 `0.x.x` 系列，major 版本严禁 ≥ 1。详见 `DEV-006 §1.1`

LYJ sidebar_order 策略和 DEV 编号管理详见 [DEV-016](docs/i18n/zh-Hans/DEV-016-lyj-sidebar-order.md)。

## Link Validation

```bash
pnpm -F @cmtx/cli exec -- cmtx analyze links <file/dir> --skip-http  # 本地死链
pnpm -F @cmtx/cli exec -- cmtx analyze links docs/i18n/zh-Hans       # 全量检查
pnpm lint:links                                                      # Lint 集成
```
