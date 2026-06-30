---
title: DEV-009 - Logging System
lang: en
---

# DEV-009: Logging System

## 1. Architecture Overview

CMTX uses the `Logger` interface defined in `@cmtx/core` as the unified logging abstraction:

```
@cmtx/core (Logger interface + consoleLogger + dummyLogger)
  ├── @cmtx/cli       → Custom createFileLogger (console + file, daily rotation)
  ├── cmtx-vscode      → UnifiedLogger (output channel + file)
  ├── @cmtx/ai         → Injected Logger
  ├── @cmtx/asset      → consoleLogger (internal library usage)
  ├── @cmtx/rule-engine → consoleLogger (internal library usage)
  ├── @cmtx/mcp-server  → consoleLogger
  ├── @cmtx/markdown-it-presigned-url  → Injected Logger
  └── WASM packages     → consoleLogger
```

## 2. Logger Interface

Defined in `@cmtx/core` (src/logger.ts):

```typescript
export interface Logger {
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
}
```

Built-in implementations:

| Implementation | Description |
|----------------|-------------|
| `dummyLogger` | no-op, all methods are empty functions. Used as default value for library package constructors |
| `consoleLogger` | Simple implementation based on `console.xxx`. Used internally by library packages |

## 3. Logger Usage Conventions

### Library Packages (@cmtx/ai, @cmtx/asset, @cmtx/rule-engine, etc.)

Accept Logger as an optional constructor parameter, defaulting to `dummyLogger`:

```typescript
import { type Logger, dummyLogger } from "@cmtx/core";

class MyService {
    constructor(private logger: Logger = dummyLogger) {}
    doWork() {
        this.logger.info("work started");
    }
}
```

Library packages may use `consoleLogger` for temporary internal debugging (not exposed to callers):

```typescript
import { consoleLogger } from "@cmtx/core";
consoleLogger.warn("Failed to load config");
```

### Application Packages (@cmtx/cli, cmtx-vscode)

Pass concrete Logger implementations:

```typescript
// CLI
import { createLogger } from "./utils/logger.js";
const logger = createLogger({ silent: false });
const service = new MyService(logger);

// VS Code
import { getUnifiedLogger } from "../infra/unified-logger.js";
const logger = getUnifiedLogger();
```

## 4. CLI Logging

### 4.1 Implementation

Hand-written implementation (`packages/cli/src/utils/logger.ts`), zero dependencies.

### 4.2 Output

| Target | Condition | Description |
|--------|-----------|-------------|
| Console | `silent: false` (i.e., `--verbose`) | stdout (info/debug) / stderr (warn/error) |
| File | Enabled by default (`disableFile: false`) | `<tmpdir>/cmtx-logs/YYYY-MM-DD.log` |

### 4.3 Format

```
2026-06-17 12:00:00 INFO  Scanning directory: ./docs
2026-06-17 12:00:01 WARN  Skipped: file not found
2026-06-17 12:00:02 ERROR Upload failed {"message":"timeout","stack":"Error: timeout\\n    at ..."}
```

### 4.4 Rotation and Retention

- Daily rotation: filename `YYYY-MM-DD.log`
- 14-day retention: scan and delete old files on startup
- No compression (CLI scenarios have low log volume)

## 5. VS Code Extension Logging

See `packages/vscode-extension/docs/i18n/zh-Hans/TODO-001-logger-refactor.md` for details.

`UnifiedLogger` has three output targets:

| Target | Description |
|--------|-------------|
| Output Channel | `[CMTX] [module] LEVEL: message` |
| Debug Console | Same format |
| File | `<extension-log-dir>/YYYY-MM-DD.log`, 10MB rotation, 7-day retention |

## 6. Error Logging Convention

All catch blocks must log through the Logger interface:

```typescript
catch (e) {
    this.logger.error("Operation failed", e);
}
```

No `catch {}` / `.catch(() => {})` silent handling.
