---
"@cmtx/cli": patch
"@cmtx/asset": patch
"@cmtx/mcp-server": patch
"cmtx-vscode": patch
"@cmtx/storage": patch
---

Unify credential resolution through `ConfigLoader.resolveStorageAdapter` (PLAN-279)

- CLI `image copy/move/presign` and `file upload` no longer assemble credentials inline; `copy`/`move` also discover the default config file when `--config` is omitted (same as `upload`/`presign`). `--provider` now only takes effect in the no-config-file fallback.
- VS Code extension builds credentials via `@cmtx/storage` instead of hand-mapped fields; this fixes Tencent COS credentials always being empty in the extension (wrong key names).
- MCP `upload` tools fall back to the config file (incl. `.cmtx/.env`) when JSON-RPC args and `process.env` are incomplete.
- Fix integration-test helper reading `TEST_CMTX_*` values with the wrong keys.
- `loadConfigFromFile` no longer substitutes twice; `loadFromFile` no longer mutates loader options.
