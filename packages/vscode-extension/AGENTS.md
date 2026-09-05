# Package: cmtx-vscode

VS Code extension for Markdown document processing and image management. Integrates CMTX libraries into the VS Code UI via commands, tree views, and code actions.

## Tech Stack

- **TypeScript** — extension logic
- **VS Code API** — activationEvents, contributes, commands, providers
- **mocha** — integration test runner
- **vitest** — unit test runner
- **vsce** — packaging and publishing
- **rolldown-plugin-wasm** — WASM bundling for web extension

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- TypeScript typecheck (tests): `tsc --noEmit -p tsconfig.test.json`
- TypeScript typecheck (tests, build): `pnpm build:test` — tsc -p tsconfig.test.json
- Unit test single file: `vitest run tests/unit/<file>`
- Build test runner: `tsc -p tsconfig.test.json`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run (unit tests)
- `pnpm test:unit` — vitest run tests/unit
- `pnpm test:coverage` — vitest run --coverage
- `pnpm test:integration` — build test runner + runTest.js (launches VS Code)
- `pnpm package` / `:dev` / `:prod` / `:prerelease` — build + package .vsix (`node scripts/package.mjs [variant]`)

## Project Structure

```
src/
  extension.ts          # VS Code activation/deactivation
  container.ts          # Dependency injection container
  commands/             # Command handlers
    rules/              # Rule-based commands (frontmatter, sections, images)
  providers/            # VS Code providers (code actions, status bar, preview)
  infra/                # Infrastructure (config, logging, env substitution)
  presigned-url/        # Presigned URL adapter
  test/                 # Integration test helpers
  # Remote Workspace（`src/remote/`）已删除：Bundle 直传取代旧同步方案（PLAN-180）。
  # `tests/unit/remote/` 为残留旧测试（仍 import 已删除的 `src/remote/*`），属代码侧清理，另建代码 PLAN 处理，本包文档不再描述 Remote 语义。
tests/
  unit/                 # Vitest unit tests（`unit/remote/` 为残留旧测试，见上）
  integration/          # Mocha integration tests (run in VS Code)
docs/                   # Extension-specific documentation
  USR-001-getting-started.md
  USR-002-commands-reference.md
  DEV-001-vscode_extension_debugging.md
  DEV-002-vscode_extension_architecture.md
  PUBLISH-001-publish-guide.md
```

## Key Conventions

- `extension.ts` exports `activate`/`deactivate` — MUST use default VS Code lifecycle
- Commands registered in `container.ts` via dependency injection
- Rule commands in `commands/rules/` follow `executeRule` pattern
- Remote Workspace 已删除，不可按其语义实现新功能；历史设计见 PLAN-173 / PLAN-180（Bundle 取代 Remote）
- Integration tests launch a real VS Code window (mocha + `runTest.js`)
- **已知阻断（2026-08）**：`build:test`（tsconfig.test.json）受 node10 解析不支持 package.json `exports` 子路径影响全面 TS2307，mocha 集成测试暂不可执行；需整体迁移 NodeNext + mocha ESM loader（预存问题，见 PLAN-173 §7 技术债）
- Packaging: always run `pnpm build` before `pnpm package:*`
- 4 packaging variants: `package` (default) / `package:dev` / `package:prod` / `package:prerelease`
- WASM bundling via `rolldown-plugin-wasm` for web extension compatibility
- `patch-package` used for modifying `@cmtx/*` dependencies in node_modules

## Architecture

```
extension.ts  (activate/deactivate)
  -> container.ts  (DI container, wires all dependencies)
    -> commands/   (individual command handlers)
    -> providers/  (VS Code UI providers)
    -> infra/      (config, env, notifications)
    -> @cmtx/*     (shared libraries)
```

## Docs

- README: [README.md](README.md)
- Commands reference: [USR-002-commands-reference.md](../../docs/i18n/zh-Hans/vscode-extension/USR-002-commands-reference.md)
- Debugging: [DEV-001-vscode_extension_debugging.md](../../docs/i18n/zh-Hans/vscode-extension/DEV-001-vscode_extension_debugging.md)
- Architecture: [DEV-002-vscode_extension_architecture.md](../../docs/i18n/zh-Hans/vscode-extension/DEV-002-vscode_extension_architecture.md)

## Configuration

配置解析委托给 `@cmtx/asset/config`，不自行解析 YAML。

| File | Purpose |
|------|---------|
| `src/infra/cmtx-config.ts` | Config loading, extract rule configs |
| `src/infra/config-watcher.ts` | File watching, auto-reload |

统一配置文档: [CFG-001](../../docs/i18n/zh-Hans/CFG-001-configuration-reference.md)
