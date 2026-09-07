---
title: Contributing
lang: en
---

# Contributing

Thank you for your interest in contributing! This repository uses a pnpm workspace Monorepo structure, currently containing 13 packages: @cmtx/core, @cmtx/template, @cmtx/storage, @cmtx/fpe-wasm, @cmtx/autocorrect-wasm, @cmtx/ai, @cmtx/markdown-it-presigned-url, @cmtx/markdown-it-presigned-url-adapter-nodejs, @cmtx/asset, @cmtx/rule-engine, @cmtx/cli, @cmtx/mcp-server, cmtx-vscode.

## Development Environment

- Node.js 22+ (recommend keeping consistent with CI)
- pnpm 10+ (declared in the packageManager field)
- ESM / TypeScript NodeNext

## Installation and Common Commands

```bash
pnpm install        # Install dependencies
pnpm build          # Recursively build all packages
pnpm test           # Recursively run Vitest
pnpm lint           # Code linting (oxlint & oxfmt)
pnpm run docs       # Generate TypeDoc API documentation
```

## Code Change Workflow

### Four Fixed Phases

#### Phase 1: Code Design and Implementation

- Design the change plan in a PLAN
- Write/update related tests in parallel
- Update affected comments (in-code comments)

#### Phase 2: Changelog Check

- Determine if a changelog entry is needed: user-visible feature changes, API signature changes, bug fixes, breaking changes require recording; doc-only/CI/refactoring skip
- Create corresponding entry based on package mode (changeset or manual)

#### Phase 3: Acceptance Check (All Required)

All code changes must pass the following four checks:

1. `pnpm build` - Build succeeds
2. `pnpm test` - Tests pass
3. `pnpm lint` - Code style check (oxlint & oxfmt)
4. `pnpm typecheck` - TypeScript type check

**Acceptance condition: all four must PASS, none optional**

#### Phase 4: Documentation Update (Execute Immediately After Acceptance)

After acceptance, update all affected documentation:

- API documentation (corresponding package's README.md)
- Architecture documentation (if package design or dependency relations change)
- Usage guides (if public API changes)
- Historical PLAN documents are excluded; only record latest status

### PLAN Design Checklist

When designing a PLAN for code changes, include the following fixed sections:

- [OK] Changelog update strategy (changeset mode or manual mode)
- [OK] Test update strategy (new, modified, or deleted tests)
- [OK] Four-check acceptance criteria (build/test/lint/typecheck)
- [OK] Documentation update list (affected files)
- [OK] Expected line count changes (build artifact size changes)

## Commit Process

1. Fork & branch
2. Development: keep ESM, strict types, follow existing code style
3. Validation: run `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm typecheck` (all four must pass)
4. Update documentation: ensure all affected READMEs and architecture docs are updated
5. Commit message: use concise verbs, clearly scope (e.g. feat(core), fix(upload), docs(cli))
6. PR: describe changes, test results, documentation updates; include screenshots or logs if necessary

## Code Style

- TypeScript strict mode, NodeNext module resolution
- Use `.js` extension in source imports (NodeNext build requirement)
- Markdown tables use space-separated pipes, blank lines around headings and lists
- Naming conventions: see [DEV-013 §1](./DEV-013-api-conventions.md)
- Do not use `import()` dynamic imports unless necessary. If used, document the necessity in a code comment. Dynamic imports of `node:*` built-in modules are prohibited (no practical benefit, adds async complexity). TypeScript type reference syntax (`import("./types").SomeType`) is not subject to this restriction

## Build Configuration

- Library packages (`@cmtx/*`, excluding `cmtx-vscode`) must specify `format: ["esm", "cjs"]` in `tsdown.config.ts`, ensuring both ESM and CJS outputs
- `package.json`'s `main`, `module`, `types`, `exports` fields must be consistent with tsdown's actual output; otherwise `validate-dist.mjs` will fail
- Application layer packages (CLI, MCP Server) may output ESM only depending on use case

## Design Principles

See [DEV-013 Function and API Design Conventions](./DEV-013-api-conventions.md):

- **Part 1 General Function Conventions**: naming, parameter design, return types, error handling
- **Part 2 API Conventions**: export strategy, cross-package principles P1-P10, Service design, CLI commands, JSDoc
- **Part 3 Review Checklist**

## Logging Conventions

- **Library packages only accept interfaces**: import `Logger` type and `dummyLogger` from `@cmtx/core`, inject via optional parameter (`logger: Logger = dummyLogger`), silent by default
- **Application layer is responsible for implementation**: CLI uses `createCliLogger()` (winston), VS Code uses `UnifiedLogger` (OutputChannel + file log), `console` itself is also a valid implementation
- **No `console.*`**: Library package code must not directly call `console.log/warn/error`, must use Logger interface
- **Log format**: messages prefixed with `[ModuleName]`, e.g. `this.logger.info("[UploadPipeline] Starting")`

## Versioning and Releases

- Current version is in `0.x` development phase, **major bumps are prohibited**
- Breaking changes (API removal, signature changes) use minor (e.g., `0.1.0` → `0.2.0`)
- Regular updates (new features, bug fixes, internal optimizations) use patch (e.g., `0.1.0` → `0.1.1`)
- The timing for `1.0.0` release is at the maintainer's discretion, typically when the API is stable and compatibility commitment is needed
- Release scope: @cmtx/* (public by default)
- Changelog maintenance: each package has its own CHANGELOG.md, following the Keep a Changelog format

## Documentation Requirements

- Each package should include a README.md describing functionality, usage, and API
- New public APIs should be documented in README or API documentation
- Major features should be recorded in CHANGELOG.md
- TypeDoc comments should be complete, including at minimum function description and parameter description

## Document Structure Overview

CMTX documentation is distributed under `docs/i18n/{lang}/`. See [DEV-010](./DEV-010-documentation-layout-and-frontmatter.md) for details.

### Quick Reference

```
Content type to modify              → Location
─────────────────────────────────────────────────
User guide (how to install/use)     → docs/i18n/{lang}/packages/<pkg>/USR-*
Development guide, architecture     → docs/i18n/{lang}/DEV-* or docs/i18n/{lang}/packages/<pkg>/DEV-*
Configuration reference             → docs/i18n/{lang}/CFG-*
Public API documentation            → docs/i18n/{lang}/api/*.md
Version changes                     → packages/<pkg>/CHANGELOG.md
```

### Document Prefix Index

| Prefix | Location                         | Purpose                       |
| ------ | -------------------------------- | ----------------------------- |
| `DEV`  | `docs/i18n/{lang}/`              | Development guides, architecture design, workflow conventions |
| `CFG`  | `docs/i18n/{lang}/`              | Configuration reference       |
| `USR`  | `docs/i18n/{lang}/packages/<pkg>/` | User guides                 |
| `PLAN` | `plans/`                         | Plan documents                |

## Issue Feedback

- Issue tracker: <https://github.com/cc01cc/cmtx-project/issues>
- Reproduction steps, logs, or minimal reproduction examples are welcome

## Verification Checklist

- [ ] Code must pass oxlint and other lint checks
- [ ] API signatures are reasonable, consistent, and only expose necessary interfaces and types (including sub-types)
- [ ] TypeDoc comments complete (including function description and parameter description)
- [ ] Related documentation updated (in-package docs, root docs)
- [ ] Test cases complete, obsolete cases removed
- [ ] Code examples complete, obsolete examples removed
- [ ] CHANGELOG.md is only updated uniformly before version release

## Package Structure Overview

### @cmtx/core

- Core library: Markdown image processing and metadata operations
- Architecture: regex-based unified architecture, focused on basic atomic operations
- Features: multiple filter modes (sourceType/hostname/absolutePath/regex), multiple delete strategies (trash/move/hard-delete), comprehensive error handling
- Output: dist directory, docs/typedoc documentation

### @cmtx/asset

- Asset management: local image upload and remote image transfer
- Architecture: config builder pattern + adapter pattern
- Features: global and per-file deduplication, smart renaming, safe recycling, exponential backoff retry, fallback strategy
- Dependencies: @cmtx/core, @cmtx/storage, @cmtx/template
- Output: dist directory, docs/typedoc documentation

### @cmtx/cli

- CLI tool: Markdown image management tool
- Architecture: based on @cmtx/core and @cmtx/asset
- Features: friendly UI (ora animations, chalk coloring), parameter validation, environment variable support
- Dependencies: @cmtx/core, @cmtx/asset, @cmtx/rule-engine, @cmtx/storage, yargs, chalk, ora
- Output: dist directory, bin/cmtx executable

### @cmtx/mcp-server

- JSON-RPC 2.0 MCP server: provides tool interface for AI agents
- Features: stdio communication, complete tool set, error handling
- Dependencies: @cmtx/core, @cmtx/asset
- Output: dist directory, bin/cmtx-mcp executable

### @cmtx/fpe-wasm

- NIST SP 800-38G FF1 format-preserving encryption (WASM)
- Implementation: Rust + wasm-pack, NIST-compliant, AES-256
- Challenges: WASM multi-target build (web/bundler), TypeScript type adaptation
- See: [Development Guide - WASM Packaging](./DEV-001-development_guide.md#9-wasm-packaging-guide)

## Related Documents

- [Development Guide](./DEV-001-development_guide.md) - development environment, common commands, WASM packaging
