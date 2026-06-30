---
"@cmtx/cli": minor
"@cmtx/asset": minor
---

Add directory scanning support to `cmtx analyze links` and introduce opt-out link checking.

### New Features

- `cmtx analyze links <dir>` now scans all matching Markdown files under a directory and aggregates results per file.
- New CLI options:
  - `--skip-local`: skip local file path checks
  - `--skip-http`: skip HTTP URL reachability checks
  - `--depth <n>`: limit directory recursion depth
  - `--glob <pattern>`: customize file matching pattern (default `**/*.md`)

### Breaking Changes

- `cmtx analyze links` now checks **both remote and local links by default**. Previously only remote links were checked unless `--include-local` was provided.
- `--include-local` is deprecated. It is now a no-op and prints a deprecation warning. Use `--skip-local` to restore the previous default behavior.

### Internal Changes

- `@cmtx/asset` `checkLinks()` options now include `skipLocal` and `skipHttp`, which take precedence over `includeLocal`.
- Added `lint:links` script to the workspace root and integrated it into `pnpm lint`.
