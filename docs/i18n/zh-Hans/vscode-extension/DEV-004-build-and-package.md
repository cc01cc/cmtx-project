---
title: VS Code 扩展 - 构建与打包指南
category: dev-guide
sidebar_order: 4
lang: zh-Hans
sidebar_group: "VS Code 扩展"
---

# VS Code 扩展 - 构建与打包指南

**文档编号**: DEV-004 \
**创建日期**: 2026-06-20 \
**最后更新**: 2026-06-20 \
**状态**: 已完成

---

## 1. 概述

在 pnpm workspace monorepo 环境中构建和打包 VS Code 扩展涉及两层挑战：tsdown 构建配置需要将所有依赖（包括 workspace 包和第三方包）打包进单个 CJS 文件，同时 vsce 打包需要跳过其与 pnpm 不兼容的依赖检查机制。

### 1.1. 问题背景

**vsce 与 pnpm 不兼容**：vsce 执行 `npm list --production --parseable --depth=99999` 来收集依赖文件，但 pnpm 使用符号链接（symlink）结构而非扁平 `node_modules`，导致 `npm list` 大量误报缺失依赖（如 `tsd-check`、`xo` 等开发依赖）。

**跨 chunk 互操作性问题**：Rolldown（tsdown 底层）默认启用自动代码分割，生成多个 chunk 文件。在 VS Code 扩展这种完全自包含的场景中，跨 chunk 的 CommonJS require wrapper 可能导出 `undefined`，表现为 `require_is_stream is not a function` 等运行时错误。

### 1.2. 解决方案概览

| 层面 | 配置 | 作用 |
|------|------|------|
| tsdown 构建 | `alwaysBundle: [/.*/]` | 将所有依赖打包进 JS |
| tsdown 构建 | `manualChunks: () => "extension"` | 禁用代码分割，单文件输出 |
| vsce 打包 | `--no-dependencies` | 跳过 pnpm 不兼容的依赖检查 |
| 应用代码 | 延迟 Logger 初始化 | 避免启动时触发复杂依赖链 |

---

## 2. tsdown 构建配置

### 2.1. 最终配置

```typescript
// packages/vscode-extension/tsdown.config.ts
import { defineConfig } from "tsdown";
import { wasm } from "rolldown-plugin-wasm";

export default defineConfig({
    entry: {
        extension: "src/extension.ts",
    },
    plugins: [
        wasm({
            targetEnv: "node",
        }),
    ],
    format: ["cjs"],
    clean: true,
    platform: "node",
    target: "node22",
    shims: false,
    sourcemap: true,
    fixedExtension: false,
    deps: {
        onlyBundle: false,
        neverBundle: ["vscode", "node:*"],
        alwaysBundle: [/.*/],
    },
    outputOptions: {
        manualChunks: () => "extension",
    },
    copy: [
        "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
        "../autocorrect-wasm/pkg/cmtx_autocorrect_wasm_bg.wasm",
    ],
});
```

### 2.2. deps 配置详解

tsdown 的 `deps` 选项控制依赖打包行为。默认情况下 `dependencies` 和 `peerDependencies` 被外部化（不打包），仅 `devDependencies` 被打包。

| 选项 | 作用 | 本项目值 |
|------|------|---------|
| `alwaysBundle` | 强制打包指定依赖，即使属于 `dependencies` | `[/.*/]` — 打包全部 |
| `neverBundle` | 显式标记为外部依赖，确保不打包 | `["vscode", "node:*"]` |
| `onlyBundle` | 白名单机制，只允许列出的依赖打包 | `false` — 禁用白名单 |

**使用 `onlyBundle` 时需要手动包含所有子依赖**，例如 `tinyglobby` 依赖 `fdir` 和 `picomatch`，这三个都需列出。`alwaysBundle: [/.*/]` 通过正则匹配全部依赖免于维护此列表。

### 2.3. 禁用代码分割

`outputOptions.manualChunks` 覆盖 Rolldown 的自动代码分割行为：

```typescript
outputOptions: {
    manualChunks: () => "extension",
}
```

**工作原理**：Rolldown 对每个模块调用 `manualChunks(id)` 确定其所属 chunk 名称。返回同一字符串使所有模块进入同一文件，避免跨 chunk 的 CJS require wrapper 互操作问题。

| 配置 | 输出 | 适用性 |
|------|------|--------|
| 默认（自动分割） | 45+ chunk 文件 | ❌ 跨 chunk require 出错 |
| `manualChunks: () => "extension"` | 单文件 | ✅ VS Code 扩展推荐 |
| `manualChunks: id => id.includes('node_modules') ? 'vendors' : 'app'` | 2 chunk | ⚠️ 仍有跨 chunk 风险 |

### 2.4. WASM 文件处理

WASM 文件不在依赖打包范围内，需要通过 `copy` 配置复制到 `dist/`：

```typescript
copy: [
    "../fpe-wasm/pkg/cmtx_fpe_wasm_bg.wasm",
    "../autocorrect-wasm/pkg/cmtx_autocorrect_wasm_bg.wasm",
],
```

同时使用 `rolldown-plugin-wasm` 的 `wasm()` 插件处理 WASM 在 Node.js 环境中的加载。

### 2.5. 构建产物结构

```
src/extension.ts
  + @cmtx/core, @cmtx/asset, @cmtx/rule-engine
  + ali-oss, tinyglobby, trash  (第三方依赖)
  ↓ tsdown (alwaysBundle + manualChunks)
dist/
├─ extension.cjs               ← 所有 JS 依赖打包进单个文件 (~5 MB)
├─ cmtx_fpe_wasm_bg.wasm       ← WASM 通过 copy 复制
├─ cmtx_autocorrect_wasm_bg.wasm
└─ *.map                        ← Source maps
```

---

## 3. vsce 打包集成

### 3.1. 问题：pnpm 与 vsce 依赖检查不兼容

vsce 在打包时执行 `npm list --production --parseable --depth=99999` 来收集所有生产依赖的绝对路径。但在 pnpm workspace 中：

- pnpm 的 `node_modules` 使用符号链接指向 `.pnpm/` 内容寻址存储
- workspace 包通过 `../../../packages/*` 的相对 symlink 连接
- `npm list` 无法正确解析这些 symlink，大量误报缺失的开发依赖（如 `tsd-check`、`xo`）

```
npm error missing: tsd-check@^0.3.0, required by p-limit@2.3.0
npm error missing: xo@^0.24.0, required by p-limit@2.3.0
```

### 3.2. 解决方案：`--no-dependencies`

```bash
vsce package --no-dependencies
```

当使用 `--no-dependencies` 时，vsce **跳过** `getNpmDependencies()` 调用，**直接返回** `[cwd]`（当前扩展目录），只打包扩展目录中的文件（根据 `.vscodeignore` 过滤）。

### 3.3. 为什么安全

因为 tsdown 已将**所有运行时依赖打包进 `dist/extension.cjs`**。vsce 不需要从 `node_modules/` 收集任何文件——所有 JS 代码已在单文件中，WASM 文件通过 `copy` 配置复制到 `dist/` 后也由 vsce 按常规文件打包。

### 3.4. .vscodeignore 配置

```gitignore
# 排除测试和源码
src/**
test/**
tests/**
**/.vscode-test/**

# 排除文档
**/docs/**

# 排除配置文件
scripts/**
patches/**
*.json
pnpm-lock.yaml

# 排除类型定义
**/*.d.ts
**/*.d.cts
**/*.d.mts
```

---

## 4. 常见问题与排查

### 4.1. 跨 chunk require 错误

**症状**：扩展安装后启动时报 `TypeError: require_xxx.require_yyy is not a function`。

**典型错误信息**：
```
TypeError: require_extension.require_is_stream is not a function
    at .../dist/dist-DOq8lDuz.cjs:12217:37
```

**根因**：Rolldown 自动代码分割产生多个 chunk。一个 chunk 中的 require wrapper 尝试通过 `require("./extension.cjs")` 访问另一个 chunk 中定义的模块导出，但 CJS getter 未被正确触发。

**诊断**：

```bash
# 检查 dist/ 中的 chunk 数量（多于 2 个即有问题）
ls -lh dist/*.cjs | wc -l

# 查看是否有跨 chunk 引用
grep -rn "require_\." dist/*.cjs | grep -v "extension.cjs"
```

**修复**：确保 `outputOptions.manualChunks: () => "extension"` 已配置（见 §2.3）。

### 4.2. Logger 延迟初始化

即使所有代码在单文件中，`winston` 日志库的依赖链（`winston → is-stream`）在扩展启动时加载可能触发底层互操作问题。

**解决方案**：使用动态 `import()` 延迟初始化 Logger，避免启动时的依赖链触发：

```typescript
// extension.ts — 延迟加载 Logger
let loggerInitialized = false;
async function ensureLoggerInitialized(): Promise<void> {
    if (loggerInitialized) return;
    try {
        const { initLogger } = await import("@cmtx/core");
        initLogger({ silent: false });
        loggerInitialized = true;
    } catch (error) {
        console.warn(
            "Failed to initialize file logger:",
            error instanceof Error ? error.message : String(error),
        );
    }
}

export async function activate(context: vscode.ExtensionContext) {
    ensureLoggerInitialized().catch(() => { /* non-blocking */ });
    // ... 其余初始化
}
```

### 4.3. 依赖缺失错误

**症状**：扩展运行时 `ModuleNotFoundError`。

**诊断**：

```bash
# 检查 extension.cjs 是否包含目标依赖
grep -c "ali-oss" dist/extension.cjs  # 应为 > 0

# 如果为 0，检查 tsdown 配置中的 deps 设置
grep -A10 "deps" tsdown.config.ts
```

**修复**：确保 `alwaysBundle: [/.*/]` 配置正确（见 §2.2），确认没有漏网的外部依赖。

### 4.4. WASM 文件缺失

**症状**：扩展运行时提示 WASM 文件找不到或 `loadWASM` 失败。

**诊断**：

```bash
# 构建后检查 dist/
ls -la dist/*.wasm

# 打包后检查 VSIX
unzip -l *.vsix | grep wasm
```

**修复**：确保 `copy` 配置中的源路径正确，WASM 文件已通过 `pnpm build` 预先构建。

### 4.5. 打包体积异常

| 现象 | 可能原因 | 处理 |
|------|---------|------|
| VSIX > 100 MB | `vsce package` 未使用 `--no-dependencies`，打包了整个 `node_modules` | 添加 `--no-dependencies` |
| VSIX > 50 MB | WASM debug symbols 或 source maps 过大 | 检查 `.vscodeignore` 排除 `*.map` |
| extension.cjs > 10 MB | 打包了不必要的开发依赖 | 检查 `onlyBundle` 配置 |

---

## 5. 完整构建流程

### 5.1. 构建

```bash
# 使用 pnpm filter（推荐）
pnpm -F cmtx-vscode build

# 或使用目录 filter
pnpm --dir packages/vscode-extension build
```

### 5.2. 验证构建产物

```bash
# 检查 JS bundle 包含所有依赖
grep -c "ali-oss" packages/vscode-extension/dist/extension.cjs

# 确认 WASM 文件存在
node packages/vscode-extension/scripts/verify-build.mjs

# 检查 dist 目录
ls -lh packages/vscode-extension/dist/
```

### 5.3. 打包

```bash
# 标准打包
pnpm -F cmtx-vscode package

# 稳定版打包
pnpm -F cmtx-vscode package:stable

# 预发布版打包
pnpm -F cmtx-vscode package:pre-release
```

### 5.4. 验证 VSIX

```bash
# 检查 VSIX 文件
ls -lh cmtx-vscode-*.vsix

# 查看 VSIX 内容
unzip -l cmtx-vscode-0.1.0.vsix

# 验证 extension.cjs 存在且大小合理
unzip -l cmtx-vscode-0.1.0.vsix | grep "extension.cjs"

# 验证 WASM 文件已打包
unzip -l cmtx-vscode-0.1.0.vsix | grep wasm
```

### 5.5. 安装和测试

```bash
# 安装
code --install-extension cmtx-vscode-0.1.0.vsix

# 卸载
code --uninstall-extension cc01cc.cmtx-vscode

# 确认扩展已激活
code --list-extensions --show-versions | grep cmtx
```

### 5.6. 发布

```bash
# 预发布
vsce publish --no-dependencies --pre-release

# 稳定版发布
vsce publish --no-dependencies
```

### 5.7. npm scripts 参考

```jsonc
{
    "scripts": {
        "build": "tsdown",
        "package": "pnpm run build && node scripts/package.mjs",
        "package:stable": "pnpm run build && node scripts/package.mjs stable",
        "package:pre-release": "pnpm run build && node scripts/package.mjs prerelease",
        "publish:pre-release": "vsce publish --no-dependencies --pre-release",
        "publish:stable": "vsce publish --no-dependencies"
    }
}
```

---

## 6. 方案对比与相关补丁

### 6.1. 方案对比

| 方案 | 维护成本 | 可靠性 | VSIX 大小 | 状态 |
|------|---------|--------|-----------|------|
| `alwaysBundle + manualChunks + --no-dependencies` | 低 | 高 | ~1.86 MB | **已采用** |
| 复制 node_modules | 中 | 高 | 大 | 历史方案 |
| vsce-pnpm（`--pnpm` 标志）| 低 | 低 | ~1 GB | 已放弃 |
| 排除依赖再 npm install | 高 | 中 | 不可控 | 已放弃 |

### 6.2. ali-oss pnpm patch

`ali-oss@6.23.0` 内部存在 TypeScript 类型导入问题（缺少 `type` 修饰符），通过 `pnpm patch` 在项目根目录 `patches/ali-oss.patch` 中修复。详见 `DEV-003-ali-oss-pnpm-patch-guide.md`。

---

## 7. 参考资源

- [tsdown 配置文档](https://tsdown.dev/options/deps)
- [Rolldown Options - manualChunks](https://rolldown.rs/options/input)
- [vsce 官方文档](https://github.com/microsoft/vscode-vsce)

---

## 8. 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|---------|------|
| 2026-06-20 | 1.0.0 | 合并 DEV-004/DEV-005/CHUNKING-FIX 为统一构建打包指南 | CMTX Team |
