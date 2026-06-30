---
title: DEV-009 -- 日志系统
category: dev-guide
sidebar_order: 9
lang: zh-Hans
---

# DEV-009: 日志系统

## 1. 架构概览

CMTX 采用 `@cmtx/core` 定义的 `Logger` 接口作为统一的日志抽象：

```
@cmtx/core (Logger 接口 + consoleLogger + dummyLogger)
  ├── @cmtx/cli       → 手写 createFileLogger（控制台 + 文件，日轮转）
  ├── cmtx-vscode      → UnifiedLogger（输出通道 + 文件）
  ├── @cmtx/ai         → 注入的 Logger
  ├── @cmtx/asset      → consoleLogger（库内部使用）
  ├── @cmtx/rule-engine → consoleLogger（库内部使用）
  ├── @cmtx/mcp-server  → consoleLogger
  ├── @cmtx/markdown-it-presigned-url  → 注入的 Logger
  └── WASM 包           → consoleLogger
```

## 2. Logger 接口

定义在 `@cmtx/core` (src/logger.ts)：

```typescript
export interface Logger {
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
}
```

内置实现：

| 实现 | 说明 |
|------|------|
| `dummyLogger` | no-op，所有方法空函数。作为库包构造函数的默认值 |
| `consoleLogger` | 基于 `console.xxx` 的简易实现。库包内部使用 |

## 3. Logger 使用规范

### 库包（@cmtx/ai, @cmtx/asset, @cmtx/rule-engine 等）

作为可选的构造参数接受 Logger，默认使用 `dummyLogger`：

```typescript
import { type Logger, dummyLogger } from "@cmtx/core";

class MyService {
    constructor(private logger: Logger = dummyLogger) {}
    doWork() {
        this.logger.info("work started");
    }
}
```

库包内部临时调试使用 `consoleLogger`（不暴露给调用方）：

```typescript
import { consoleLogger } from "@cmtx/core";
consoleLogger.warn("Failed to load config");
```

### 应用包（@cmtx/cli, cmtx-vscode）

传入具体的 Logger 实现：

```typescript
// CLI
import { createLogger } from "./utils/logger.js";
const logger = createLogger({ silent: false });
const service = new MyService(logger);

// VS Code
import { getUnifiedLogger } from "../infra/unified-logger.js";
const logger = getUnifiedLogger();
```

## 4. CLI 日志

### 4.1 实现

手写实现（`packages/cli/src/utils/logger.ts`），零依赖。

### 4.2 输出

| 目标 | 条件 | 说明 |
|------|------|------|
| 控制台 | `silent: false`（即 `--verbose`） | stdout（info/debug）/ stderr（warn/error） |
| 文件 | 默认启用（`disableFile: false`） | `<tmpdir>/cmtx-logs/YYYY-MM-DD.log` |

### 4.3 格式

```
2026-06-17 12:00:00 INFO 扫描目录: ./docs
2026-06-17 12:00:01 WARN 跳过: file not found
2026-06-17 12:00:02 ERROR 上传失败 {"message":"timeout","stack":"Error: timeout\\n    at ..."}
```

### 4.4 轮转与保留

- 按日轮转：文件名 `YYYY-MM-DD.log`
- 保留 14 天：启动时扫描旧文件删除
- 不压缩（CLI 场景日志量小）

## 5. VS Code 扩展日志

详见 `packages/vscode-extension/docs/i18n/zh-Hans/TODO-001-logger-refactor.md`。

`UnifiedLogger` 三路输出：

| 目标 | 说明 |
|------|------|
| Output Channel | `[CMTX] [module] LEVEL: message` |
| Debug Console | 同格式 |
| 文件 | `<extension-log-dir>/YYYY-MM-DD.log`，10MB 轮转，7 天保留 |

## 6. 错误日志规范

所有 catch 块必须通过 Logger 接口记录日志：

```typescript
catch (e) {
    this.logger.error("操作失败", e);
}
```

禁止 `catch {}` / `.catch(() => {})` 静默。
