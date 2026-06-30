---
title: DEV-014 -- CMTX 测试策略与覆盖率标准
category: dev-guide
sidebar_order: 14
lang: zh-Hans
---

# DEV-014: CMTX 测试策略与覆盖率标准

> CMTX 项目的三层测试架构设计、覆盖率分层目标、各层测试方法、运行命令和持续维护要求的持久化文档。

## 1. 测试架构总览

CMTX 使用三层测试策略：

```
E2E（子进程 spawn）
   完整管线验证（CLI/MCP 二进制入口 → 依赖链 → 输出，无外部服务凭据时走 fallback 路径）
   ┌─────────────────────────────────────────────────┐
   │ Integration（同一进程，真实凭据）                  │
   │   OSS/COS 适配器、AI Provider 适配器级验证          │
   │   ┌─────────────────────────────────────────────┐│
   │   │ Unit（同一进程，vi.mock）                     ││
   │   │   纯函数、命令导出、handler 逻辑、工具函数       ││
   │   └─────────────────────────────────────────────┘│
   └─────────────────────────────────────────────────┘
```

| 层 | 目录 | 范围 | 外部依赖 | CI 策略 |
|---|------|------|---------|--------|
| **Unit** | `tests/` | 单函数、单模块、命令导出 | `vi.mock()` 模拟 | ✅ 全量 |
| **Integration** | `tests/integration/` | 适配器级（OSS/COS/AI） | 真实凭据 | ⚠️ 凭据有则跑 |
| **E2E** | `tests/e2e/` | 完整二进制管线 | 构建产物 + 真实凭据 | ✅ 无凭据跑非云路径，有凭据全量 |

E2E 是 Integration 的超集：Integration 仅测适配器本身（`storage.putObject()` 能否上传到 OSS），E2E 测完整管线（`cmtx image upload` → CLI 解析参数 → 调用 asset service → storage adapter → OSS → CLI 输出）。E2E 还覆盖参数解析、错误分发、输出格式化等 Integration 不覆盖的环节。

## 2. 覆盖率分层目标

### 2.1. 各包目标

| 架构层 | 包 | Lines | Branches | Functions |
|--------|---|-------|----------|-----------|
| Foundation | core, storage | ≥ 90% | ≥ 80% | ≥ 90% |
| Foundation | template, fpe-wasm, autocorrect-wasm | ≥ 70% | ≥ 60% | ≥ 70% |
| Tooling | markdown-it-presigned-url, adapter-nodejs | ≥ 70% | ≥ 60% | ≥ 70% |
| Orchestration | asset | ≥ 65% | ≥ 50% | ≥ 65% |
| Processing | rule-engine | ≥ 65% | ≥ 50% | ≥ 65% |
| Application | ai | ≥ 70% | ≥ 55% | ≥ 70% |
| Application | cli | ≥ 50% | ≥ 40% | ≥ 50% |
| Application | mcp-server | ≥ 15% (unit) + E2E | — | ≥ 20% |
| Application | vscode-extension | ≥ 55% (unit) | ≥ 45% | ≥ 55% |

### 2.2. 优先级原则

覆盖优先级：**公共导出 API** > **关键分支路径** > **异常处理** > **边缘场景**

不追求 100%。以下代码类型可跳过覆盖：

- 死代码（定义但从未被调用的函数）
- 不可达分支（类型守卫确保的 default case）
- 平台特定分支（非 CI 运行平台）
- 防御性 catch 块（正常输入下不会触发）

### 2.3. 死代码清理原则

代码审查或覆盖分析中发现死代码（定义但未被任何代码路径调用的函数），应直接删除而非添加测试覆盖。死代码增加维护成本且扭曲覆盖率统计。

**示例**：`filter.ts` 中的 `mayContainLocalImages`、`_mayContainFile`、`replace.ts` 中的 `_checkHtmlImageMatch` 均已被删除。

## 3. 各层详细策略

### 3.1. Unit 测试

- **适用范围**：所有包中不依赖 I/O 和外部服务的纯函数
- **Mock 原则**：对外部依赖使用 `vi.mock()`，对 I/O 操作使用幻影测试
- **文件位置**：各包 `tests/` 目录
- **运行**：`pnpm test` 或 `pnpm -F @cmtx/<name> exec vitest run`

**CLI 命令测试策略**：CLI 命令通过 yargs 注册，handler 调用 `@cmtx/asset` 和 `@cmtx/storage` 的服务。单元测试分为两层：

1. **导出检查**：验证 `command`/`describe`/`builder` 导出正确（`tests/commands/`）
2. **Mock 依赖测试**：`vi.mock("@cmtx/asset")` 注入模拟服务，验证 handler 逻辑

### 3.2. Integration 测试

集成测试仅存在于**适配器边界包**——即直接封装外部服务（云存储、AI API）的包。应用层包（CLI、MCP Server）不包含集成测试，其对外部服务的调用通过底层适配器的集成测试覆盖，自身只保留 unit + E2E。

| 有集成测试 | 理由 | 无集成测试 | 理由 |
|-----------|------|-----------|------|
| `@cmtx/storage` | 封装 OSS/COS SDK，需真实凭据验证上传/下载 | `@cmtx/cli` | CLI 调用 storage 适配器，集成在 storage 层验证 |
| `@cmtx/ai` | 封装 DeepSeek/Alibaba API，需真实 key 验证生成 | `@cmtx/mcp-server` | MCP handler 调用底层库，协议层由 E2E 覆盖 |

- **适用范围**：云存储适配器（OSS/COS）、AI provider（DeepSeek/Alibaba）
- **凭证配置**：统一配置文件 `tests/integration/config.jsonc`
- **配置模板**：`tests/integration/config.example.jsonc`
- **跳过机制**：使用 `describe.skipIf` 在无凭证时自动跳过
- **运行**：各包独立的 `test:integration` 脚本

### 3.3. E2E 测试

#### 3.3.1. 测试文件结构

CLI 与 MCP Server 的 E2E 测试位于包内的 `tests/e2e/`：

```
packages/cli/
├── tests/
│   ├── e2e/                          # CLI 子进程 E2E
│   │   ├── analyze.e2e.test.ts       # analyze 系列（images/links/check-url）
│   │   ├── format.e2e.test.ts        # format --dry-run
│   │   ├── section-numbers.e2e.ts    # section-numbers add --dry-run
│   │   ├── image.e2e.test.ts         # image cleanup --dry-run
│   │   ├── publish.e2e.test.ts       # publish --dry-run（凭据门控）
│   │   └── fixtures/                 # 测试用 fixture
│   │       ├── sample.md
│   │       └── cmtx.test.yaml
│   └── commands/                     # Unit（已有）
├── temp-e2e/                         # E2E 运行时临时目录（gitignored）

packages/mcp-server/
├── tests/
│   ├── e2e/                          # 子进程 E2E（JSON-RPC STDIO 协议）
│   │   └── server.e2e.test.ts        # 14 个工具 handler 全部覆盖
│   ├── server.test.ts                # Unit
│   └── rule-adapter.test.ts          # Unit

packages/vscode-extension/
├── src/test/
│   └── suite/                        # @vscode/test-electron 集成测试
│       ├── commands.test.ts
│       ├── contract.test.ts
│       ├── extension.test.ts
│       ├── presigned-url.test.ts
│       ├── rule-execution.test.ts
│       ├── upload.test.ts
│       └── upload-integration.test.ts
```

#### 3.3.2. 子进程 E2E 模式

CLI 与 MCP Server 共用同一子进程模式，区别在通信协议：

```
─── CLI E2E ───
beforeAll: pnpm build（确保 dist/cli.mjs 是最新）
spawn("node", ["dist/cli.mjs", "analyze", "images", "."])
  → 基于 fixtures/ 目录运行
  → 断言 stdout 包含预期输出
  → 断言 exit code === 0
afterAll: cleanup temp-e2e/

─── MCP E2E ───
beforeAll: spawn("node", ["dist/server.mjs"])
  → 等待 stdout 输出 ready 信号
stdin:  JSON-RPC {"method":"tools/call","params":{...}}
stdout: JSON-RPC {"result":{...}} 或 {"error":{...}}
afterAll: kill child process
```

#### 3.3.3. 凭据策略

```
E2E tests/
├── analyze.e2e.test.ts      # 无需凭据，始终运行（CMTX_E2E=true）
├── format.e2e.test.ts       # 无需凭据，始终运行
├── section-numbers.e2e.ts   # 无需凭据，始终运行
├── image.e2e.test.ts        # 混合：本地分析无凭据，上传门控
└── publish.e2e.test.ts      # gate by credential
```

- 无凭据路径通过 `describe.runIf(process.env.CMTX_E2E !== "false")` 控制开关
- 凭据路径通过 `describe.runIf(HAS_CREDENTIALS)` 门控
- `CMTX_E2E=false` 可跳过所有 E2E 测试，用于 `pnpm test` 全量运行时不重复执行

#### 3.3.4. gitignore 规则

```gitignore
# Playwright E2E artifacts
playwright-report/     # CMTX 不使用，对齐三方规范
test-results/          # CMTX 不使用，对齐三方规范
screenshots/           # 手动截图存档，对齐三方规范
**/temp-e2e/           # E2E 运行时临时文件
coverage/              # vitest --coverage 输出
.vscode-test/          # @vscode/test-electron 下载缓存
```

`*-snapshots/` 不在 gitignore 中——CMTX 无视觉基线，但保留规则与三方规范一致。

## 4. 架构约束说明

### 4.1. MCP Server 覆盖率约束

MCP STDIO 服务器的代码构成：

| 层 | 行数占比 | 测试方式 |
|---|---------|---------|
| 纯工具函数（getStringArg/getNumberArg/getBooleanArg） | ~2% | unit test |
| 协议循环（for await...process.stdin, write()） | ~11% | E2E test (子进程) |
| Handler 实现（文件 I/O、OSS/COS 适配器交互） | ~65% | E2E test (子进程) |
| 类型定义、配置常量 | ~22% | 不适用 |

vitest v8 coverage 仅追踪同一进程内的代码。子进程测试产生的覆盖不计入 unit 覆盖率统计。因此在 `vitest.config.ts` 中设定了较低的 thresholds（lines 15%）并附带了架构说明注释。所有 14 个工具 handler 的协议层调用由 E2E 测试覆盖。

### 4.2. VS Code Extension 覆盖率约束

`src/providers/` 和 `src/infra/editor.ts` 从 vitest coverage 中排除，因为这些模块直接依赖 VS Code API，在 vitest 环境中不可使用。它们由 mocha 集成测试（真实 VS Code Extension Host）覆盖，但 mocha 不纳入 vitest 覆盖率统计。

当前 7 个 suite 文件覆盖：扩展激活验证、命令注册检查、合约测试、预签名 URL 功能、上传流程。

## 5. 运行命令

### 5.1. Unit

```bash
# 全量
pnpm test

# 单包
pnpm -F @cmtx/<name> exec vitest run

# 单文件
pnpm -F @cmtx/<name> exec vitest run tests/<file>.test.ts

# 带覆盖率
pnpm -F @cmtx/<name> exec vitest run --coverage
```

### 5.2. Integration

```bash
# 存储适配器（需凭据配置文件）
pnpm -F @cmtx/storage exec vitest run tests/integration/

# AI provider（需凭据）
pnpm -F @cmtx/ai exec vitest run tests/integration/
```

### 5.3. E2E

```bash
# CLI E2E（需先 pnpm build）
pnpm -F @cmtx/cli exec vitest run tests/e2e/

# 跳过所有 E2E（pnpm test 时默认跳过）
CMTX_E2E=false pnpm -F @cmtx/cli exec vitest run tests/e2e/

# MCP Server E2E（14 工具覆盖）
pnpm -F @cmtx/mcp-server exec vitest run tests/e2e/

# VS Code 扩展集成测试
cd packages/vscode-extension && node out/test/runTest.js
```

## 6. 质量门禁

### 6.1. CI 验证命令

```bash
# 全量验证
pnpm build && pnpm test && pnpm lint && pnpm typecheck

# 单包覆盖率
pnpm -F @cmtx/<name> exec vitest run --coverage

# E2E 测试（CI 单独 job）
cmtx_e2e=false pnpm -F @cmtx/cli exec vitest run tests/e2e/
pnpm -F @cmtx/mcp-server exec vitest run tests/e2e/

# Silent catch 审计
grep -rn "catch {" packages/ --include="*.ts" --include="*.vue" | grep -v "logger\|console"
```

### 6.2. 新增代码要求

- 新 `export function` / `export class` 必须有关联的测试
- 新增依赖后检查 peer deps 完整性（参考 `dependency-management` skill）
- 每个 catch 块必须有日志输出（`logger.warn`/`logger.error`/`console.warn`）

### 6.3. 已知预存问题

| 问题 | 类型 | 说明 |
|------|------|------|
| asset `download-assets-service.test.ts` HTTP fallback 30s 超时 | 网络依赖 | 测试 httpbin.org，外部网络不稳定 |
| cli `links.test.ts` output format 5s 超时 | 网络依赖 | 同上 |
| vscode-extension `ali-oss` build 失败 | 依赖 | `THeaderEncoding` 导出缺失，上游问题 |

## 7. 统一测试配置

集成测试凭据统一存储在 `tests/integration/config.jsonc`，结构如下：

```jsonc
{
    "storage": {
        "aliyun": { /* OSS 凭据 */ },
        "tencent": { /* COS 凭据 */ }
    },
    "ai": {
        "deepseek": { /* AI API key */ },
        "alibaba": { /* AI API key */ }
    }
}
```

各包通过相对路径 `../../tests/integration/config.jsonc` 读取。配置模板为 `tests/integration/config.example.jsonc`。

## 8. 版本历史

| 版本 | 日期 | 变更 |
|------|------|------|
| v1.0 | 2026-06-14 | 初始创建，基于 PLAN-066 实施结果 |
| v1.1 | 2026-06-16 | 重构 §3 结构，新增 §3.3 E2E 详细策略；原 §4.3/4.4 移入正确位置；新增 §5 运行命令 |
| v1.2 | 2026-06-17 | MCP Server `tests/integration/` → `tests/e2e/` 重命名；§3.2 补充集成测试边界原则；同步更新 §5/§6 命令路径 |
