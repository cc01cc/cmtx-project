# Package: @cmtx/autocorrect-wasm

AutoCorrect WASM bindings for CMTX. Rust source compiled to WebAssembly, providing text linting and formatting capabilities.

## Tech Stack

- **Rust** — autocorrect engine with config/ignorer modules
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
  lib.rs          # Rust entry point, autocorrect bindings
  config.rs       # Rust configuration module
  ignorer.rs      # Rust ignore/file filter module
  autocorrect.ts  # TypeScript autocorrect wrapper
  index.ts        # Public API exports
tests/            # Rust tests (cargo test)
pkg/              # WASM artifacts (gitignored)
dist/             # TypeScript build output
Cargo.toml        # Rust dependencies
```

## Key Conventions

- `build:wasm` MUST run before `tsdown` (automated in `build` script)
- Rust source has 3 modules: `lib.rs`, `config.rs`, `ignorer.rs`
- Two test suites: Rust (`cargo test`) and TypeScript (`vitest`)
- `build:release` for production, `build` for development
- WASM target: `web` (not bundler/node)
