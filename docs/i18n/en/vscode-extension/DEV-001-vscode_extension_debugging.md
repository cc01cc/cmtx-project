---
title: "VS Code Extension - Debugging Guide"
lang: en
---

# VS Code Extension Development Debugging Guide

This document focuses on debugging configuration and common issues for the CMTX VS Code extension.

## 5. Debug Configuration Examples

### 5.1. launch.json Configuration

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
            // Use internalConsole to output console.log to DEBUG CONSOLE
            "console": "internalConsole"
        }
    ]
}
```

### 5.2. Best Practices for Log Output in Extensions

```typescript
import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
    // Create a dedicated output channel
    const outputChannel = vscode.window.createOutputChannel("CMTX");

    // Log extension activation
    outputChannel.appendLine(`[${new Date().toISOString()}] Extension activated`);

    // Register command
    const disposable = vscode.commands.registerCommand("cmtx.image.upload", async () => {
        outputChannel.appendLine(`[${new Date().toISOString()}] Upload command triggered`);

        try {
            // Execute upload logic
            const result = await performUpload();
            outputChannel.appendLine(`[${new Date().toISOString()}] Upload completed: ${result}`);
        } catch (error) {
            outputChannel.appendLine(`[${new Date().toISOString()}] Upload failed: ${error}`);
            console.error("Upload error:", error); // Also output to DEBUG CONSOLE
        }
    });

    context.subscriptions.push(disposable);
    context.subscriptions.push(outputChannel);
}
```

---

## 6. Common Issues

### 6.1. Where does console.log output go?

It depends on the `console` setting in `launch.json`:

- `"console": "internalConsole"` (default) -> **DEBUG CONSOLE of Host VS Code**
- `"console": "integratedTerminal"` -> TERMINAL

**Important**: console.log output goes to the DEBUG CONSOLE of the **Host VS Code** window, not the Extension Development Host window.

### 6.2. Why is the Extension Development Host's Debug Console empty?

Because the **debugger runs in Host VS Code**, not in Extension Development Host:

| Window                           | Debugger Location      | DEBUG CONSOLE Status                       |
| -------------------------------- | ---------------------- | ------------------------------------------ |
| **Host VS Code**                 | Debugger runs here     | Shows all extension console.log output     |
| **Extension Development Host**   | Only the debug target  | **Empty** (no debugger)                    |

### 6.3. How to debug a WebView?

1. Open the WebView in Extension Development Host
2. Use `Help > Toggle Developer Tools`
3. Inspect WebView content in the Elements panel
4. View WebView console.log in the Console panel

### 6.4. Can extensions access VS Code's DOM?

**No**. For security reasons, VS Code does not allow extensions to access the main editor's DOM. Extensions can only use the official API for UI extension.

### 6.5. If I only use OutputChannel, will the DEBUG CONSOLE still have output?

**No**, the DEBUG CONSOLE will have no output.

`console.log()` and `outputChannel.appendLine()` are two **completely independent** output mechanisms:

| Method                        | Output Target   | Description                              |
| ----------------------------- | --------------- | ---------------------------------------- |
| `console.log()`               | DEBUG CONSOLE   | Node.js standard output, captured by debugger |
| `outputChannel.appendLine()`  | OUTPUT panel    | VS Code API dedicated channel            |

**Example comparison**:

```typescript
// This line outputs to DEBUG CONSOLE
console.log("Debug message");

// This line outputs to the OUTPUT panel
outputChannel.appendLine("Output message");
```

**If only using OutputChannel**:

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // Only use OutputChannel, no console.log
    channel.appendLine("Extension activated");
}
```

Result:

- OUTPUT panel -> has output
- DEBUG CONSOLE -> **no output** (empty)

**Recommended practice**: use both, or choose based on the scenario

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // Use console.log during development (visible in DEBUG CONSOLE)
    console.log("Extension activating...");

    // Use OutputChannel for user-visible logs
    channel.appendLine("Extension activated");
    channel.show(); // Automatically open the OUTPUT panel
}
```

**Advanced: redirect console.log to OutputChannel**

You can unify output to OutputChannel:

```typescript
export function activate(context: vscode.ExtensionContext) {
    const channel = vscode.window.createOutputChannel("MyExt");

    // Redirect console.log to OutputChannel
    const originalLog = console.log;
    console.log = (...args) => {
        const message = args.map((a) => String(a)).join(" ");
        channel.appendLine(`[LOG] ${message}`);
        // originalLog(...args); // Optional: keep DEBUG CONSOLE output too
    };

    console.log("This appears in the OUTPUT panel");
    // DEBUG CONSOLE will have no output (unless you uncomment the originalLog line)
}
```

**Summary**:

| Code used                               | DEBUG CONSOLE        | OUTPUT panel  |
| --------------------------------------- | -------------------- | ------------- |
| Only `console.log`                      | Has                  | None          |
| Only `outputChannel.appendLine`         | **None**             | Has           |
| Both                                    | Has                  | Has           |
| Redirect `console.log` -> OutputChannel | None (unless kept)   | Has           |

### 6.6. Which window does the Debug Console output go to when debugging with F5?

**Important clarification**: When F5 starts debugging, the Debug Console output goes to **Host VS Code** (the original window), not the Extension Development Host.

#### 6.6.1. Confirmed by official documentation

According to [Your First Extension](https://code.visualstudio.com/api/get-started/your-first-extension):

> "Inside the editor, open `src/extension.ts` and press F5... This will compile and run the extension in a new **Extension Development Host** window."

According to [Debug code with Visual Studio Code](https://code.visualstudio.com/docs/debugtest/debugging):

> "**Debug console**: enables viewing and interacting with the output of your code running in the debugger."

**Official documentation confirms**:

- F5 opens a new Extension Development Host window
- Debug Console displays debugging output

#### 6.6.2. Based on actual observation

**Official documentation does not specify**: which window the Debug Console output goes to.

The following is based on debugging architecture inference and actual observation:

| Window                           | Debugger Location      | Debug Console                    |
| -------------------------------- | ---------------------- | -------------------------------- |
| **Host VS Code**                 | Debugger runs here     | Shows the debugged extension's console.log |
| **Extension Development Host**   | Only the debug target  | Empty (no debugger)              |

**Architecture diagram**:

```
Host VS Code                                    Extension Development Host
    |                                                    |
    +-- Debugger runs here                               +-- No debugger
    +-- Debug Console shows extension output             +-- Debug Console is empty
    \-- Press F5 to start debugging                      \-- Extension code executes here
            |                                                    |
            +------------- Debug protocol transfer --------------+
```

**console.log flow**:

```
Extension Development Host's Extension Host
    |
    +-- Executes extension code
    +-- console.log(...)
    |
    \-- Transferred via debug protocol -----------> Host VS Code
                                                        |
                                                        \-- Debug Console displays it
```

**Why is it designed this way?**

| Reason             | Description                                                    |
| ------------------ | -------------------------------------------------------------- |
| **Debugger isolation** | Debugger in Host VS Code does not affect Extension Development Host |
| **Convenient debugging** | Debugger, breakpoints, and variable inspection are in your familiar environment |
| **Centralized output** | All debugging output is in Host VS Code's Debug Console for easy viewing |

### 6.7. Debug Console shows output from all extensions

**Important**: The Debug Console displays **all output from the entire Extension Host process**, not just the extension being developed.

#### 6.7.1. Confirmed by official documentation

Official documentation does not specify this behavior.

#### 6.7.2. Based on actual observation

The following is based on observations from the actual debugging environment:

| Output source                        | Example                                       |
| ------------------------------------ | --------------------------------------------- |
| **The extension you are developing** | `INFO [presigned-url] Initializing presigned URL feature` |
| **Other enabled extensions**         | `Kilo Code extension is now active`           |
| **Node.js warnings**                 | `[DEP0040] DeprecationWarning`                |
| **VS Code system information**       | `[reconnection-grace-time] Extension host`    |

**Architecture diagram**:

```
Extension Development Host
    |
    \-- Extension Host
            |
            +-- Your extension
            |   \-- console.log("[CMTX] Your message")
            |
            +-- Kilo Code
            |   \-- console.log("Kilo Code extension is now active")
            |
            +-- ESLint
            |   \-- console.log(...)
            |
            \-- Other extensions...
                \-- console.log(...)
                        |
                        \-- All output --> Host VS Code Debug Console
```

**How to distinguish your extension's output?**

**Method 1: Add a prefix**

```typescript
console.log("[CMTX] Your message here");
```

**Method 2: Use OutputChannel (recommended)**

```typescript
const channel = vscode.window.createOutputChannel("CMTX");
channel.appendLine("Your message here");
```

This way your extension logs appear in the **CMTX channel of the OUTPUT panel** instead of Debug Console, completely isolated from other extensions' output.

**Summary**:

| Question                                | Answer                                            |
| --------------------------------------- | ------------------------------------------------- |
| Does Debug Console only show my extension? | **No**, it shows all output from the entire Extension Host |
| How to distinguish my extension's output? | Add a prefix or use OutputChannel                |
| Does this affect debugging?             | No, but you may need to filter through the output |

---

## References

- [VS Code Extension API - Your First Extension](https://code.visualstudio.com/api/get-started/your-first-extension)
