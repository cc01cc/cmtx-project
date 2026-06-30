# Package: @cmtx/fpe-wasm

NIST SP 800-38G FF1 format-preserving encryption via WASM. Rust source compiled to WebAssembly, wrapped in TypeScript.

## Tech Stack

- **Rust** — core FF1 encryption (wasm-pack target web)
- **TypeScript** — WASM bindings and public API
- **wasm-pack** 0.14 — Rust-to-WASM compilation and testing

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- TypeScript typecheck (tests): `tsc --noEmit -p tsconfig.test.json`
- Rust test: `cargo test`
- TypeScript single test: `vitest run tests/<file>.test.ts`

### Full Suite

- `pnpm build` — wasm-pack build + tsdown
- `pnpm test` — wasm-pack test --node + vitest run
- `pnpm docs` — typedoc
- `pnpm docs:rust` — cargo doc --no-deps
- `pnpm build:release` — wasm-pack release build + tsdown

## Project Structure

```
src/
  lib.rs          # Rust FF1 implementation
  crypto.ts       # TypeScript crypto utilities
  index.ts        # Public API exports
tests/            # Rust tests (cargo test)
pkg/              # WASM artifacts (gitignored)
dist/             # TypeScript build output
Cargo.toml        # Rust dependencies
Cargo.lock
```

## Key Conventions

- `build:wasm` MUST run before `tsdown` (automated in `build` script)
- Rust source: `src/lib.rs`, tests in `tests/` (standard Cargo layout)
- TypeScript source: `src/*.ts` mirrors WASM exports
- Two test suites: Rust (`cargo test`) and TypeScript (`vitest`)
- `build:release` for production, `build` for development
- WASM target: `web` (not bundler/node)

## 近期变更

- FF1 便捷函数（`createFF1Cipher`、`encryptString`、`decryptString`、`prepareFPEKey`）已在本包中导出（SPRINT-010），无需从 `@cmtx/rule-engine` 中转
