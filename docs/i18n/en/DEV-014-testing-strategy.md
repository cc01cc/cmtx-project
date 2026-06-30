---
title: DEV-014 - CMTX Testing Strategy and Coverage Standards
lang: en
---

# DEV-014: CMTX Testing Strategy and Coverage Standards

> Persistent document covering CMTX's three-layer test architecture design, layered coverage targets, testing methods per layer, run commands, and ongoing maintenance requirements.

## 1. Test Architecture Overview

CMTX uses a three-layer testing strategy:

```
E2E (child process spawn)
   Complete pipeline validation (CLI/MCP binary entry → dependency chain → output, fallback path when no external service credentials)
   ┌─────────────────────────────────────────────────┐
   │ Integration (same process, real credentials)      │
   │   OSS/COS adapters, AI Provider adapter-level validation      │
   │   ┌─────────────────────────────────────────────┐│
   │   │ Unit (same process, vi.mock)                 ││
   │   │   Pure functions, command exports, handler logic, utilities     ││
   │   └─────────────────────────────────────────────┘│
   └─────────────────────────────────────────────────┘
```

| Layer | Directory | Scope | External Dependencies | CI Strategy |
|-------|-----------|-------|----------------------|-------------|
| **Unit** | `tests/` | Single function, single module, command exports | `vi.mock()` simulation | ✅ Full |
| **Integration** | `tests/integration/` | Adapter-level (OSS/COS/AI) | Real credentials | ⚠️ Run if credentials present |
| **E2E** | `tests/e2e/` | Complete binary pipeline | Build artifacts + real credentials | ✅ Run non-cloud paths without credentials, full with credentials |

E2E is a superset of Integration: Integration only tests the adapter itself (can `storage.putObject()` upload to OSS), while E2E tests the complete pipeline (`cmtx image upload` → CLI parses args → calls asset service → storage adapter → OSS → CLI output). E2E also covers parameter parsing, error distribution, output formatting, etc., which Integration does not cover.

## 2. Layered Coverage Targets

### 2.1. Per-Package Targets

| Architecture Layer | Package | Lines | Branches | Functions |
|--------------------|---------|-------|----------|-----------|
| Foundation | core, storage | ≥ 90% | ≥ 80% | ≥ 90% |
| Foundation | template, fpe-wasm, autocorrect-wasm | ≥ 70% | ≥ 60% | ≥ 70% |
| Tooling | markdown-it-presigned-url, adapter-nodejs | ≥ 70% | ≥ 60% | ≥ 70% |
| Orchestration | asset | ≥ 65% | ≥ 50% | ≥ 65% |
| Processing | rule-engine | ≥ 65% | ≥ 50% | ≥ 65% |
| Application | ai | ≥ 70% | ≥ 55% | ≥ 70% |
| Application | cli | ≥ 50% | ≥ 40% | ≥ 50% |
| Application | mcp-server | ≥ 15% (unit) + E2E | — | ≥ 20% |
| Application | vscode-extension | ≥ 55% (unit) | ≥ 45% | ≥ 55% |

### 2.2. Priority Principles

Coverage priority: **Public export API** > **Key branch paths** > **Exception handling** > **Edge cases**

Do not pursue 100%. The following code types can skip coverage:

- Dead code (functions defined but never called)
- Unreachable branches (default cases ensured by type guards)
- Platform-specific branches (not running on CI platform)
- Defensive catch blocks (won't trigger with normal input)

### 2.3. Dead Code Cleanup Principle

Dead code discovered during code review or coverage analysis (functions defined but never called by any code path) should be directly deleted rather than adding test coverage. Dead code increases maintenance costs and distorts coverage statistics.

**Example**: `mayContainLocalImages`, `_mayContainFile` in `filter.ts`, `_checkHtmlImageMatch` in `replace.ts` have all been deleted.

## 3. Detailed Layer Strategies

### 3.1. Unit Tests

- **Scope**: Pure functions in all packages that don't depend on I/O or external services
- **Mocking principle**: Use `vi.mock()` for external dependencies, phantom tests for I/O operations
- **File location**: Each package's `tests/` directory
- **Run**: `pnpm test` or `pnpm -F @cmtx/<name> exec vitest run`

**CLI Command Test Strategy**: CLI commands are registered via yargs, handlers call `@cmtx/asset` and `@cmtx/storage` services. Unit tests have two layers:

1. **Export check**: Verify `command`/`describe`/`builder` exports are correct (`tests/commands/`)
2. **Mock dependency test**: `vi.mock("@cmtx/asset")` injects mock services, verifies handler logic

### 3.2. Integration Tests

Integration tests only exist in **adapter boundary packages** — those that directly encapsulate external services (cloud storage, AI APIs). Application layer packages (CLI, MCP Server) do not contain integration tests; their external service calls are covered by lower-layer adapter integration tests, and they only retain unit + E2E.

| Has Integration Tests | Reason | No Integration Tests | Reason |
|-----------------------|--------|---------------------|--------|
| `@cmtx/storage` | Encapsulates OSS/COS SDK, needs real credentials to verify upload/download | `@cmtx/cli` | CLI calls storage adapter, verified at storage layer |
| `@cmtx/ai` | Encapsulates DeepSeek/Alibaba API, needs real key to verify generation | `@cmtx/mcp-server` | MCP handler calls lower-level libraries, protocol layer covered by E2E |

- **Scope**: Cloud storage adapters (OSS/COS), AI providers (DeepSeek/Alibaba)
- **Credential config**: Unified config file `tests/integration/config.jsonc`
- **Config template**: `tests/integration/config.example.jsonc`
- **Skip mechanism**: `describe.skipIf` auto-skips when no credentials present
- **Run**: Per-package `test:integration` scripts

### 3.3. E2E Tests

#### 3.3.1. Test File Structure

CLI and MCP Server E2E tests are located in each package's `tests/e2e/`:

```
packages/cli/
├── tests/
│   ├── e2e/                          # CLI child process E2E
│   │   ├── analyze.e2e.test.ts       # analyze series (images/links/check-url)
│   │   ├── format.e2e.test.ts        # format --dry-run
│   │   ├── section-numbers.e2e.ts    # section-numbers add --dry-run
│   │   ├── image.e2e.test.ts         # image cleanup --dry-run
│   │   ├── publish.e2e.test.ts       # publish --dry-run (credential gated)
│   │   └── fixtures/                 # Test fixtures
│   │       ├── sample.md
│   │       └── cmtx.test.yaml
│   └── commands/                     # Unit (existing)
├── temp-e2e/                         # E2E runtime temp directory (gitignored)

packages/mcp-server/
├── tests/
│   ├── e2e/                          # Child process E2E (JSON-RPC STDIO protocol)
│   │   └── server.e2e.test.ts        # All 14 tool handlers covered
│   ├── server.test.ts                # Unit
│   └── rule-adapter.test.ts          # Unit

packages/vscode-extension/
├── src/test/
│   └── suite/                        # @vscode/test-electron integration tests
│       ├── commands.test.ts
│       ├── contract.test.ts
│       ├── extension.test.ts
│       ├── presigned-url.test.ts
│       ├── rule-execution.test.ts
│       ├── upload.test.ts
│       └── upload-integration.test.ts
```

#### 3.3.2. Child Process E2E Pattern

CLI and MCP Server share the same child process pattern, differing only in communication protocol:

```
─── CLI E2E ───
beforeAll: pnpm build (ensure dist/cli.mjs is latest)
spawn("node", ["dist/cli.mjs", "analyze", "images", "."])
  → runs against fixtures/ directory
  → assert stdout contains expected output
  → assert exit code === 0
afterAll: cleanup temp-e2e/

─── MCP E2E ───
beforeAll: spawn("node", ["dist/server.mjs"])
  → wait for stdout ready signal
stdin:  JSON-RPC {"method":"tools/call","params":{...}}
stdout: JSON-RPC {"result":{...}} or {"error":{...}}
afterAll: kill child process
```

#### 3.3.3. Credential Strategy

```
E2E tests/
├── analyze.e2e.test.ts      # No credentials needed, always runs (CMTX_E2E=true)
├── format.e2e.test.ts       # No credentials needed, always runs
├── section-numbers.e2e.ts   # No credentials needed, always runs
├── image.e2e.test.ts        # Mixed: local analysis no credentials, upload gated
└── publish.e2e.test.ts      # Gate by credential
```

- Credential-free paths controlled by `describe.runIf(process.env.CMTX_E2E !== "false")`
- Credential paths gated by `describe.runIf(HAS_CREDENTIALS)`
- `CMTX_E2E=false` skips all E2E tests, used when `pnpm test` runs everything without duplication

#### 3.3.4. gitignore Rules

```gitignore
# Playwright E2E artifacts
playwright-report/     # CMTX doesn't use, aligned with third-party conventions
test-results/          # CMTX doesn't use, aligned with third-party conventions
screenshots/           # Manual screenshot archive, aligned with third-party conventions
**/temp-e2e/           # E2E runtime temp files
coverage/              # vitest --coverage output
.vscode-test/          # @vscode/test-electron download cache
```

`*-snapshots/` not in gitignore — CMTX has no visual baselines, but keeps the rule aligned with third-party conventions.

## 4. Architecture Constraint Notes

### 4.1. MCP Server Coverage Constraints

MCP STDIO server code composition:

| Layer | Line Ratio | Testing Method |
|-------|-----------|---------------|
| Pure utility functions (getStringArg/getNumberArg/getBooleanArg) | ~2% | unit test |
| Protocol loop (for await...process.stdin, write()) | ~11% | E2E test (child process) |
| Handler implementations (file I/O, OSS/COS adapter interaction) | ~65% | E2E test (child process) |
| Type definitions, config constants | ~22% | Not applicable |

Vitest v8 coverage only tracks code within the same process. Coverage from child process tests is not counted in unit coverage statistics. Therefore, lower thresholds (lines 15%) are set in `vitest.config.ts` with architecture explanation comments. All 14 tool handler protocol layer calls are covered by E2E tests.

### 4.2. VS Code Extension Coverage Constraints

`src/providers/` and `src/infra/editor.ts` are excluded from vitest coverage, as these modules directly depend on VS Code API which is not available in the vitest environment. They are covered by mocha integration tests (real VS Code Extension Host), but mocha is not included in vitest coverage statistics.

Currently 7 suite files cover: extension activation validation, command registration check, contract tests, presigned URL functionality, upload workflow.

## 5. Run Commands

### 5.1. Unit

```bash
# Full
pnpm test

# Single package
pnpm -F @cmtx/<name> exec vitest run

# Single file
pnpm -F @cmtx/<name> exec vitest run tests/<file>.test.ts

# With coverage
pnpm -F @cmtx/<name> exec vitest run --coverage
```

### 5.2. Integration

```bash
# Storage adapter (needs credential config file)
pnpm -F @cmtx/storage exec vitest run tests/integration/

# AI provider (needs credentials)
pnpm -F @cmtx/ai exec vitest run tests/integration/
```

### 5.3. E2E

```bash
# CLI E2E (requires pnpm build first)
pnpm -F @cmtx/cli exec vitest run tests/e2e/

# Skip all E2E (default when running pnpm test)
CMTX_E2E=false pnpm -F @cmtx/cli exec vitest run tests/e2e/

# MCP Server E2E (14 tool coverage)
pnpm -F @cmtx/mcp-server exec vitest run tests/e2e/

# VS Code extension integration tests
cd packages/vscode-extension && node out/test/runTest.js
```

## 6. Quality Gates

### 6.1. CI Validation Commands

```bash
# Full validation
pnpm build && pnpm test && pnpm lint && pnpm typecheck

# Single package coverage
pnpm -F @cmtx/<name> exec vitest run --coverage

# E2E tests (CI separate job)
cmtx_e2e=false pnpm -F @cmtx/cli exec vitest run tests/e2e/
pnpm -F @cmtx/mcp-server exec vitest run tests/e2e/

# Silent catch audit
grep -rn "catch {" packages/ --include="*.ts" --include="*.vue" | grep -v "logger\|console"
```

### 6.2. New Code Requirements

- New `export function` / `export class` must have associated tests
- After adding new dependencies, check peer deps completeness (see `dependency-management` skill)
- Each catch block must have log output (`logger.warn`/`logger.error`/`console.warn`)

### 6.3. Known Pre-existing Issues

| Issue | Type | Description |
|-------|------|-------------|
| asset `download-assets-service.test.ts` HTTP fallback 30s timeout | Network dependency | Tests httpbin.org, external network unstable |
| cli `links.test.ts` output format 5s timeout | Network dependency | Same as above |
| vscode-extension `ali-oss` build failure | Dependency | `THeaderEncoding` export missing, upstream issue |

## 7. Unified Test Configuration

Integration test credentials are stored in `tests/integration/config.jsonc`, structured as:

```jsonc
{
    "storage": {
        "aliyun": { /* OSS credentials */ },
        "tencent": { /* COS credentials */ }
    },
    "ai": {
        "deepseek": { /* AI API key */ },
        "alibaba": { /* AI API key */ }
    }
}
```

Each package reads via relative path `../../tests/integration/config.jsonc`. Config template is `tests/integration/config.example.jsonc`.

## 8. Version History

| Version | Date | Changes |
|---------|------|---------|
| v1.0 | 2026-06-14 | Initial creation, based on PLAN-066 implementation results |
| v1.1 | 2026-06-16 | Restructured §3, added §3.3 E2E detailed strategy; moved previous §4.3/4.4 to correct positions; added §5 Run Commands |
| v1.2 | 2026-06-17 | MCP Server `tests/integration/` → `tests/e2e/` rename; §3.2 supplemented integration test boundary principles; synced §5/§6 command paths |
