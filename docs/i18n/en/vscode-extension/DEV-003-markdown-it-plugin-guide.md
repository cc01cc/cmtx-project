---
title: "VS Code Extension - markdown-it Plugin Guide"
lang: en
---

# Markdown-it Plugin Development Guide

## 1. Overview

VS Code's Markdown preview feature is based on the [markdown-it](https://github.com/markdown-it/markdown-it) library. Extensions can modify rendering output by providing markdown-it plugins.

## 2. Core Concepts

### 2.1. Nature of Markdown Preview

**Important**: Markdown Preview is a **Webview**, not native UI.

| Feature              | Native UI         | Webview            | Markdown Preview    |
| -------------------- | ----------------- | ------------------ | ------------------- |
| **Rendering technology** | VS Code native components | Custom HTML/CSS/JS | Custom HTML/CSS/JS  |
| **Process**          | VS Code main process | Independent render process | Independent render process |
| **Communication**    | Direct API calls  | postMessage        | postMessage         |
| **markdown-it**      | ❌ Not supported  | ✅ Supported       | ✅ Uses markdown-it |
| **Custom rendering rules** | ❌ Not supported | ✅ Supported       | ✅ Supported        |

### 2.2. Architecture Position

```
VS Code Main Process
    Webview Render Process
        Markdown Preview
            - Loads markdown-it
            - Executes markdown-it plugins
            - Renders Markdown to HTML

Extension Host (Node.js)
    - Registers markdown-it plugins
    - Provides plugin configuration and callback functions
    - Calls external APIs or SDKs
```

## 3. Basic Usage

### 3.1. Registering a markdown-it Plugin

```typescript
// extension.ts
import * as vscode from "vscode";
import type MarkdownIt from "markdown-it";

export function activate(context: vscode.ExtensionContext) {
    return {
        extendMarkdownIt(md: MarkdownIt) {
            // Register your plugin
            return md.use(myPlugin, options);
        },
    };
}
```

### 3.2. A Simple markdown-it Plugin

```typescript
// my-plugin.ts
import type MarkdownIt from "markdown-it";

export function myPlugin(md: MarkdownIt, options: any) {
    // Save the original rendering rule
    const originalImageRule = md.renderer.rules.image;

    // Override the image rendering rule
    md.renderer.rules.image = (tokens, idx, options, env, self) => {
        const token = tokens[idx];
        const src = token.attrGet("src");

        // Modify image URL
        if (src && shouldModify(src)) {
            token.attrSet("src", modifyUrl(src));
        }

        // Call the original rendering rule
        return originalImageRule(tokens, idx, options, env, self);
    };
}
```

## 4. Supporting Multiple Plugins

### 4.1. Chained Registration

```typescript
// extension.ts
export function activate(context: vscode.ExtensionContext) {
    return {
        extendMarkdownIt(md: MarkdownIt) {
            // Register multiple plugins (chained calls)
            return md.use(plugin1, options1).use(plugin2, options2).use(plugin3, options3);
        },
    };
}
```

### 4.2. Plugin Execution Order

Plugins execute in registration order. Later plugins can override rules set by earlier ones.

**Important**: Be aware of potential conflicts between plugins.

### 4.3. Avoiding Plugin Conflicts

```typescript
// Good practice: save the original rule
export function safePlugin(md: MarkdownIt) {
    const originalRule = md.renderer.rules.image;

    md.renderer.rules.image = (tokens, idx, options, env, self) => {
        // Your custom logic
        modifyToken(tokens[idx]);

        // Call the original rule (instead of rendering directly)
        return originalRule(tokens, idx, options, env, self);
    };
}
```

## 5. Communicating with Extension Host

### 5.1. Why Communication is Needed?

markdown-it plugins run in a Webview (browser environment), while certain features require:

- Accessing the file system
- Calling Node.js SDKs
- Accessing network resources (restricted by CSP)

### 5.2. Communication Mechanism

VS Code's `extendMarkdownIt` API already encapsulates communication through callback functions:

```typescript
// extension.ts (Extension Host)
export function activate(context: vscode.ExtensionContext) {
    return {
        extendMarkdownIt(md: MarkdownIt) {
            return md.use(myPlugin, {
                // Communicate with Extension Host via callback functions
                getData: (key: string) => {
                    // Executes in Extension Host
                    return getDataFromFileSystem(key);
                },
                requestData: async (key: string) => {
                    // Asynchronous call to Extension Host
                    return await fetchFromAPI(key);
                },
            });
        },
    };
}
```

### 5.3. Complete Example

```typescript
// Plugin definition (pure rendering, zero dependencies)
export interface PluginOptions {
    getData: (key: string) => string;
    requestData: (key: string) => Promise<string>;
}

export function myPlugin(md: MarkdownIt, options: PluginOptions) {
    md.renderer.rules.image = (tokens, idx, opts, env, self) => {
        const token = tokens[idx];
        const src = token.attrGet("src");

        // Call callback function (actually executes in Extension Host)
        const data = options.getData(src);

        // Asynchronous request
        options.requestData(src).then((result) => {
            // Process result
            refreshPreview();
        });

        return self.renderToken(tokens, idx, opts);
    };
}
```

## 6. Plugin Design Principles

### 6.1. Pure Rendering Principle

Recommended: markdown-it plugins should only handle rendering and not directly depend on Node.js modules.

```typescript
// Good design: pure rendering
export function goodPlugin(md: MarkdownIt, options: Options) {
    md.renderer.rules.image = (tokens, idx, opts, env, self) => {
        // Only operates on tokens, does not call external APIs
        modifyToken(tokens[idx]);
        return self.renderToken(tokens, idx, opts);
    };
}

// Bad design: directly depends on Node.js modules
export function badPlugin(md: MarkdownIt) {
    const fs = require("fs"); // Will error in Webview!

    md.renderer.rules.image = (tokens, idx, opts, env, self) => {
        const data = fs.readFileSync("..."); // Error!
        return self.renderToken(tokens, idx, opts);
    };
}
```

### 6.2. Callback Function Design

Recommended: communicate externally via callback functions to keep the plugin generic.

```typescript
// Good design: get data via callbacks
export interface PluginOptions {
    getData: (key: string) => string;
    requestData: (key: string) => Promise<string>;
}

export function goodPlugin(md: MarkdownIt, options: PluginOptions) {
    // Uses options.getData and options.requestData
}
```

### 6.3. Error Handling

```typescript
export function robustPlugin(md: MarkdownIt, options: Options) {
    const originalRule = md.renderer.rules.image;

    md.renderer.rules.image = (tokens, idx, opts, env, self) => {
        try {
            // Your logic
            modifyToken(tokens[idx]);
        } catch (error) {
            // Fall back to original rendering on error
            console.error("Plugin error:", error);
        }

        return originalRule(tokens, idx, opts, env, self);
    };
}
```

## 7. Common Issues

### 7.1. Q1: Can one extension register multiple markdown-it plugins?

**A**: Yes, use chained calls:

```typescript
return md.use(plugin1).use(plugin2).use(plugin3);
```

### 7.2. Q2: Can plugins conflict with each other?

**A**: They can, if multiple plugins modify the same rendering rule. Solutions:

- Save the original rule
- Call the original rule after custom logic
- Pay attention to plugin registration order

### 7.3. Q3: Can markdown-it plugins be used outside of a Webview?

**A**: Yes, markdown-it plugins are pure JavaScript and can be used in any environment that supports markdown-it (Node.js, browser, etc.).

### 7.4. Q4: How to call external APIs from a plugin?

**A**: Through callback functions. The plugin does not call APIs directly; instead, callback functions in the options allow the caller (Extension Host) to handle them.

## 8. Reference Documentation

- [VS Code Markdown Extension API](https://code.visualstudio.com/api/extension-guides/markdown-extension)
- [markdown-it Official Documentation](https://markdown-it.github.io/)
- [DEV-002-vscode_extension_architecture.md](./DEV-002-vscode_extension_architecture.md) - Extension architecture explained
- [DEV-002-vscode_extension_architecture.md](./DEV-002-vscode_extension_architecture.md) - Presigned URL architecture analysis

---

_Creation Date: 2026-04-08_
