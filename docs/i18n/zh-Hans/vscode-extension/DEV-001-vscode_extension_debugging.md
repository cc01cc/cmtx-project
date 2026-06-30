---
title: "VS Code 扩展 - 调试指南"
category: dev-guide
sidebar_order: 1
lang: zh-Hans
sidebar_group: "VS Code 扩展"
---

# VS Code 扩展开发调试指南

本文档聚焦 CMTX VS Code 扩展的调试配置和常见问题。

## 5. 调试配置示例

### 5.1. launch.json 配置

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Run Extension",
            "type": "extensionHost",
            "request": "launch",
            "args": ["--extensionDevelopmentPath=${workspaceFolder}"],
            "outFiles": ["${workspaceFolder}/dist/**/*.js"],
            "preLaunchTask": "${defaultBuildTask}",
            // 使用 internalConsole 将 console.log 输出到 DEBUG CONSOLE
            "console": "internalConsole"
        }
    ]
}
```

### 5.2. 扩展中的日志输出最佳实践

```typescript
import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
    // 创建专用输出通道
    const outputChannel = vscode.window.createOutputChannel("CMTX");

    // 记录扩展激活
    outputChannel.appendLine(`[${new Date().toISOString()}] Extension activated`);

    // 注册命令
    const disposable = vscode.commands.registerCommand("cmtx.image.upload", async () => {
        outputChannel.appendLine(`[${new Date().toISOString()}] Upload command triggered`);

        try {
            // 执行上传逻辑
            const result = await performUpload();
            outputChannel.appendLine(`[${new Date().toISOString()}] Upload completed: ${result}`);
        } catch (error) {
            outputChannel.appendLine(`[${new Date().toISOString()}] Upload failed: ${error}`);
            console.error("Upload error:", error); // 同时输出到 DEBUG CONSOLE
        }
    });

    context.subscriptions.push(disposable);
    context.subscriptions.push(outputChannel);
}
```

---

## 6. 常见问题

### 6.1. console.log 输出到哪里？

取决于 `launch.json` 中的 `console` 配置：

- `"console": "internalConsole"` (默认) -> **Host VS Code 的 DEBUG CONSOLE**
- `"console": "integratedTerminal"` -> TERMINAL

**重要**：console.log 的输出在 **Host VS Code** 窗口的 DEBUG CONSOLE，而不是 Extension Development Host 窗口。

### 6.2. 为什么 Extension Development Host 的 Debug Console 是空的？

因为 **调试器运行在 Host VS Code**，而不是 Extension Development Host：

| 窗口                           | 调试器位置       | DEBUG CONSOLE 状态              |
| ------------------------------ | ---------------- | ------------------------------- |
| **Host VS Code**               | 调试器在这里运行 | 显示所有扩展的 console.log 输出 |
| **Extension Development Host** | 只是被调试的目标 | **空的**（没有调试器）          |

### 6.3. 如何调试 WebView?

1. 在 Extension Development Host 中打开 WebView
2. 使用 `Help > Toggle Developer Tools`
3. 在 Elements 面板中检查 WebView 内容
4. 在 Console 中查看 WebView 的 console.log

### 6.4. 扩展可以访问 VS Code 的 DOM 吗？

**不可以**。VS Code 出于安全考虑，扩展无法访问主界面的 DOM。只能通过官方 API 进行 UI 扩展。

### 6.5. 如果只使用 OutputChannel，DEBUG CONSOLE 还会有输出吗？

**不会**，DEBUG CONSOLE 中不会有输出。

`console.log()` 和 `outputChannel.appendLine()` 是两个**完全独立**的输出机制：

| 方式                         | 输出目标      | 说明                           |
| ---------------------------- | ------------- | ------------------------------ |
| `console.log()`              | DEBUG CONSOLE | Node.js 标准输出，被调试器捕获 |
| `outputChannel.appendLine()` | OUTPUT 面板   | VS Code API 专用通道           |

**示例对比**：

```typescript
// 这行会输出到 DEBUG CONSOLE
console.log("Debug message");

// 这行会输出到 OUTPUT 面板
outputChannel.appendLine("Output message");
```

**如果只使用 OutputChannel**：

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // 只用 OutputChannel，不用 console.log
    channel.appendLine("Extension activated");
}
```

结果：

- OUTPUT 面板 → 有输出
- DEBUG CONSOLE → **无输出**（空的）

**推荐做法**：两者都用，或者根据场景选择

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // 开发调试时用 console.log（DEBUG CONSOLE 可见）
    console.log("Extension activating...");

    // 用户可见的日志用 OutputChannel
    channel.appendLine("Extension activated");
    channel.show(); // 自动打开 OUTPUT 面板
}
```

**高级：重定向 console.log 到 OutputChannel**

可以统一输出到 OutputChannel：

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // 重定向 console.log 到 OutputChannel
    const originalLog = console.log;
    console.log = (...args) => {
        const message = args.map((a) => String(a)).join(" ");
        channel.appendLine(`[LOG] ${message}`);
        // originalLog(...args); // 可选：同时保留 DEBUG CONSOLE 输出
    };

    console.log("这条会出现在 OUTPUT 面板");
    // DEBUG CONSOLE 不会有输出（除非取消注释 originalLog 那一行）
}
```

**总结**：

| 代码中使用                           | DEBUG CONSOLE        | OUTPUT 面板 |
| ------------------------------------ | -------------------- | ----------- |
| 只用 `console.log`                   | 有                   | 无          |
| 只用 `outputChannel.appendLine`      | **无**               | 有          |
| 两者都用                             | 有                   | 有          |
| 重定向 `console.log` → OutputChannel | 无（除非保留原输出） | 有          |

### 6.6. F5 调试时 Debug Console 输出在哪个窗口？

**重要澄清**：F5 启动调试后，Debug Console 的输出在 **Host VS Code**（原窗口），而不是 Extension Development Host。

#### 6.6.1. 官方文档确认的内容

根据 [Your First Extension](https://code.visualstudio.com/api/get-started/your-first-extension)：

> "Inside the editor, open `src/extension.ts` and press F5... This will compile and run the extension in a new **Extension Development Host** window."

根据 [Debug code with Visual Studio Code](https://code.visualstudio.com/docs/debugtest/debugging)：

> "**Debug console**: enables viewing and interacting with the output of your code running in the debugger."

**官方文档明确确认**：

- F5 会打开一个新的 Extension Development Host 窗口
- Debug Console 显示调试输出

#### 6.6.2. 基于实际观察的内容

**官方文档未明确说明**：Debug Console 的输出在哪个窗口。

以下内容基于调试架构推断和实际观察：

| 窗口                           | 调试器位置       | Debug Console                |
| ------------------------------ | ---------------- | ---------------------------- |
| **Host VS Code**               | 调试器在这里运行 | 显示被调试扩展的 console.log |
| **Extension Development Host** | 只是被调试的目标 | 空（没有调试器）             |

**架构图**：

```
Host VS Code                                    Extension Development Host
    |                                                    |
    +-- 调试器运行在这里                                  +-- 没有调试器
    +-- Debug Console 显示扩展输出                       +-- Debug Console 是空的
    \-- 按 F5 启动调试                                   \-- 扩展代码在这里执行
            |                                                    |
            +------------- 调试协议传输 --------------------------+
```

**console.log 的流向**：

```
Extension Development Host 的 Extension Host
    |
    +-- 执行扩展代码
    +-- console.log(...)
    |
    \-- 通过调试协议传输 -----------> Host VS Code
                                        |
                                        \-- Debug Console 显示
```

**为什么这样设计？**

| 原因           | 说明                                                          |
| -------------- | ------------------------------------------------------------- |
| **调试器隔离** | 调试器在 Host VS Code 中，不会影响 Extension Development Host |
| **方便调试**   | 调试器、断点、变量查看都在你熟悉的开发环境中                  |
| **输出集中**   | 所有调试输出在 Host VS Code 的 Debug Console，方便查看        |

### 6.7. Debug Console 显示的是所有扩展的输出

**重要**：Debug Console 显示的是 **整个 Extension Host 进程的所有输出**，不仅仅是正在开发的扩展。

#### 6.7.1. 官方文档确认的内容

官方文档未明确说明此行为。

#### 6.7.2. 基于实际观察的内容

以下内容基于实际调试环境的观察：

| 输出来源             | 示例                                         |
| -------------------- | -------------------------------------------- |
| **你正在开发的扩展** | `INFO [presigned-url] 初始化预签名 URL 功能` |
| **其他已启用的扩展** | `Kilo Code extension is now active`          |
| **Node.js 警告**     | `[DEP0040] DeprecationWarning`               |
| **VS Code 系统信息** | `[reconnection-grace-time] Extension host`   |

**架构图**：

```
Extension Development Host
    |
    \-- Extension Host
            |
            +-- 你的扩展
            |   \-- console.log("[CMTX] Your message")
            |
            +-- Kilo Code
            |   \-- console.log("Kilo Code extension is now active")
            |
            +-- ESLint
            |   \-- console.log(...)
            |
            \-- 其他扩展...
                \-- console.log(...)
                        |
                        \-- 所有输出 --> Host VS Code Debug Console
```

**如何区分你的扩展的输出？**

**方法 1：添加前缀**

```typescript
console.log("[CMTX] Your message here");
```

**方法 2：使用 OutputChannel（推荐）**

```typescript
const channel = vscode.window.createOutputChannel("CMTX");
channel.appendLine("Your message here");
```

这样你的扩展日志会出现在 **OUTPUT 面板的 CMTX 通道**，而不是 Debug Console，完全隔离其他扩展的输出。

**总结**：

| 问题                               | 答案                                       |
| ---------------------------------- | ------------------------------------------ |
| Debug Console 只显示你开发的扩展？ | **否**，显示整个 Extension Host 的所有输出 |
| 如何区分你的扩展输出？             | 添加前缀或使用 OutputChannel               |
| 这会影响调试吗？                   | 不影响，但可能需要过滤查看                 |

---

## 参考

- [VS Code Extension API - Your First Extension](https://code.visualstudio.com/api/get-started/your-first-extension)
