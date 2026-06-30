---
title: "VS Code 扩展 - 架构"
category: dev-guide
sidebar_order: 2
lang: zh-Hans
sidebar_group: "VS Code 扩展"
---

# VS Code 扩展架构层次详解

## 7. CMTX 扩展架构分析

### 7.1. 当前组件分布

| 组件                               | 类型           | 说明            |
| ---------------------------------- | -------------- | --------------- |
| Commands (`upload`, `download` 等) | Extension Host | 核心功能入口    |
| Status Bar                         | 原生 UI        | 显示配置状态    |
| Code Action Provider               | Extension Host | 图片代码操作    |
| Markdown Preview Provider          | Webview        | 预签名 URL 预览 |

### 7.2. 架构评估

**优点**：

- 主要使用轻量级组件（Commands、Status Bar）
- Webview 仅用于必要的自定义渲染（Markdown 预览）
- 符合官方性能建议

**可选优化**：

- 考虑添加 Tree View 展示图片资源列表
- 可在 Sidebar 中显示文档图片概览

### 7.3. 图片上传入口对比

系统共有 5 个上传入口，按触发方式分为**编辑器文本级**和**文件级**两类：

#### 7.3.1. 入口总览

| # | 入口 | 触发方式 | 处理范围 | 实现路径 | 如何获取编辑器引用 | 支持未保存编辑器？ |
|---|------|----------|----------|---------|-------------------|-------------------|
| 1 | `cmtx.image.upload` | 编辑器右键 -> CMTX 子菜单 / `Ctrl+Shift+P` | **选区**内图片 | editor text -> rule -> `engine.executeRule("upload-images", { selection })` -> `editor.edit()` | `vscode.window.activeTextEditor` — 直接返回当前编辑器 | **是** — 读 editor.document.getText()，写 editor.edit() |
| 2 | `cmtx.rule.upload-images` | `Ctrl+Shift+P` | 整个**编辑器文档** | editor text -> rule -> `engine.executeRule("upload-images")` -> `editor.edit()` | `vscode.window.activeTextEditor` — 同上 | **是** — 同上 |
| 3 | `cmtx.explorer.uploadFile` | Explorer 右键 `.md` 文件 | 整个**文件** | `FileAccessor` -> `publishAndReplaceFile` -> rule -> `FileAccessor.writeText` | `vscode.workspace.textDocuments.find(d => d.uri.fsPath === path)` — 遍历已打开的文档 | **是** — VSCodeFileAccessor 探知文件是否已打开 |
| 4 | `cmtx.explorer.uploadDirectory` | Explorer 右键目录 | 目录内所有 md | `FileAccessor` -> `publishAndReplaceDirectory` -> rule -> 批量写回 | 同上，逐文件探知 | **是** — 同上 |
| 5 | `cmtx upload` (CLI) | 命令行 | 单个 md 文件 | `fs.readFile` -> `publishAndReplaceFile` -> `fs.writeFile` | 无，CLI 无 VSCode API | **不适用** |

#### 7.3.2. 两类获取编辑器引用的方式

**入口 1/2（编辑器文本级）**:

依赖 `vscode.window.activeTextEditor` —— 直接获取当前活动编辑器。如果用户没有打开 Markdown 编辑器，命令直接报错退出。

```typescript
// executeRuleCommand -> validateMarkdownEditor
const editor = vscode.window.activeTextEditor;
if (!editor || editor.document.languageId !== "markdown") {
    showError("Please open a Markdown file first");
    return;
}
// 确定知道"当前正在编辑哪个文件"
const context = {
    document: editor.document.getText(),    // 包含未保存修改
    filePath: editor.document.uri.fsPath,
};
```

**入口 3/4（文件级）**:

收到的是 `vscode.Uri`（Explorer 右键传入的文件路径），文件可能没打开。通过遍历 `vscode.workspace.textDocuments` 来**探知**该文件是否已打开。

```typescript
// VSCodeFileAccessor.readText
const doc = vscode.workspace.textDocuments
    .find(d => d.uri.fsPath === path);
if (doc) {
    return doc.getText();         // 编辑器内存版本，包含未保存修改
}
return fs.readFile(path, "utf-8"); // 磁盘版本
```

写回同理：

```typescript
// VSCodeFileAccessor.writeText
const doc = vscode.workspace.textDocuments
    .find(d => d.uri.fsPath === path);
if (doc) {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(doc.uri, fullRange, newContent);
    await vscode.workspace.applyEdit(edit);  // 通过 VSCode 编辑引擎
    return;
}
await fs.writeFile(path, content, "utf-8");
```

#### 7.3.3. FileAccessor 策略模式

`FileAccessor` 是库包层（`@cmtx/asset`, `@cmtx/rule-engine`）定义的接口，将"未保存编辑器"的处理与库包逻辑解耦：

```typescript
interface FileAccessor {
    readText(path: string): Promise<string>;
    writeText(path: string, content: string): Promise<void>;
}
```

| 环境 | 实现类 | readText | writeText |
|------|--------|----------|-----------|
| VSCode | `VSCodeFileAccessor` | 编辑器打开 -> `doc.getText()` : `fs.readFile` | 编辑器打开 -> `WorkspaceEdit.apply` : `fs.writeFile` |
| CLI | `FsFileAccessor` | `fs.readFile` | `fs.writeFile` |

入口 1/2 不经过 `FileAccessor`，它们在 VSCode 应用层直接用 VSCode API。入口 3/4/5 通过 `publishAndReplaceFile` 调用库包，库包函数只认 `FileAccessor` 接口。

#### 7.3.4. 统一的上传路径

所有入口最终都收敛于 `batchUploadImages`：

```
入口 1/2 -> executeRuleCommand -> engine.executeRule("upload-images") -> assetService.uploadImagesInDocument -> batchUploadImages(sources) -> uploadSingleImage
入口 3/4 -> publishAndReplaceFile -> engine.executeRule("upload-images") -> 同上                                      -> 同上
入口 5   -> publishAndReplaceFile -> engine.executeRule("upload-images") -> 同上                                      -> 同上
```

区别仅在于：1/2 在 VSCode 应用层处理文件 I/O，3/4/5 通过 `publishAndReplaceFile` 和注入的 `FileAccessor` 处理。

```json
{
    "extensionKind": ["workspace"]
}
```

**原因**：

- CMTX 需要访问工作区文件（Markdown 文件、图片）
- 需要执行文件操作（上传、下载）
- 符合 Workspace Extension 的典型用途

---

## 8. 最佳实践

### 8.1. 选择扩展类型

| 需求               | 推荐 extensionKind                             |
| ------------------ | ---------------------------------------------- |
| 需要访问工作区文件 | `["workspace"]`                                |
| 只需要本地资源     | `["ui"]`                                       |
| 两者都可以         | `["workspace", "ui"]` 或 `["ui", "workspace"]` |

### 8.2. 选择 UI 技术

| 原则                     | 说明                       |
| ------------------------ | -------------------------- |
| **优先使用原生 UI**      | 性能好，风格统一，用户熟悉 |
| **必要时才使用 Webview** | 需要完全自定义 UI 时       |

## 9. WSL2 / DevContainer 环境下的扩展开发

### 9.1. 架构适用性

WSL2 和 DevContainer 都是**远程开发场景**，之前的架构说明完全适用：

| 场景                  | 远程类型          | Extension Host 位置           |
| --------------------- | ----------------- | ----------------------------- |
| **本地 Windows 开发** | 无远程            | 本地 Extension Host           |
| **WSL2 开发**         | Remote-WSL        | WSL2 中的 Extension Host      |
| **DevContainer 开发** | Remote-Containers | 容器中的 Extension Host       |
| **Remote-SSH 开发**   | Remote-SSH        | 远程服务器中的 Extension Host |

### 9.7. CMTX 的配置

```json
{
    "extensionKind": ["workspace"]
}
```

**原因**：

- CMTX 需要访问工作区中的 Markdown 文件和图片
- 在 WSL2/DevContainer 环境中，这些文件在 Linux 文件系统中
- 扩展代码需要在 WSL2/DevContainer 中执行

### 9.8. 最佳实践

| 建议                         | 说明                                               |
| ---------------------------- | -------------------------------------------------- |
| **使用 VS Code API**         | `vscode.Uri`, `vscode.workspace.fs` 自动处理跨平台 |
| **使用 Node.js 跨平台 API**  | `os.homedir()`, `path.join()`                      |
| **避免硬编码路径**           | 使用相对路径或配置                                 |
| **统一换行符**               | 使用 LF                                            |
| **测试多环境**               | 在 CI/CD 中测试 Windows 和 Linux                   |
| **设置正确的 extensionKind** | 根据资源访问需求配置                               |

## 10. F5 调试扩展的架构

### 10.1. Extension Development Host 概念

按 F5 启动调试时，VS Code 会创建一个新的 VS Code 窗口，称为 **Extension Development Host**。这个窗口会加载正在开发的扩展。

### 10.4. 关键特性

| 特性               | 说明                                                        |
| ------------------ | ----------------------------------------------------------- |
| **UI 渲染**        | 每个 VS Code 窗口在 Windows 本地有独立的 UI 渲染            |
| **VS Code Server** | 同一个 DevContainer 中的所有 VS Code 窗口共用同一个 Server  |
| **Extension Host** | 每个 VS Code 窗口有独立的 Extension Host 进程               |
| **调试支持**       | Development Host 通过 `--inspect-brk` 参数支持调试器 attach |

### 10.5. 设计优势

| 优势         | 说明                                                       |
| ------------ | ---------------------------------------------------------- |
| **资源效率** | 共用 Server，减少内存和 CPU 占用                           |
| **隔离性**   | 独立 Extension Host，Development Host 崩溃不影响原 VS Code |
| **调试便利** | 可以在开发环境中直接调试扩展代码                           |
| **实时测试** | 修改代码后重新 F5 即可测试，无需重新安装扩展               |

### 10.6. 与本地开发模式的对比

| 维度                    | 本地开发 (无 DevContainer) | DevContainer 开发   |
| ----------------------- | -------------------------- | ------------------- |
| **Host VS Code UI**     | Windows 本地               | Windows 本地        |
| **Dev Host UI**         | Windows 本地               | Windows 本地        |
| **VS Code Server**      | 无（本地模式不需要）       | DevContainer 中共用 |
| **Host Extension Host** | Windows 本地               | DevContainer        |
| **Dev Extension Host**  | Windows 本地               | DevContainer        |

---

## 11. 注意事项：编辑器未保存状态

### 11.1. 问题

编辑器中打开的文件，其内存中的内容可能与磁盘上的内容不一致（用户编辑但未保存）。CMTX 的图片操作（上传、删除、转移）需要读取和修改文档内容，必须考虑此场景。

典型故障：用户编辑文档后未保存即执行上传 -> 上传管道读取磁盘旧版本 -> 选区偏移量在旧版本中对应不同内容 -> 操作失败或结果错误。

### 11.2. 解决方案：FileAccessor 接口

通过 `FileAccessor` 接口抽象文档读写，VS Code 扩展使用 `VSCodeFileAccessor` 实现：

- `readText`: 优先读取编辑器内存（`editor.document.getText()`），回退到磁盘
- `writeText`: 优先通过 `WorkspaceEdit` 写入（支持 undo/redo），回退到 `fs.writeFile`

```
FileAccessor (接口)
+-- FsFileAccessor      -> 读写磁盘（CLI/MCP Server）
+-- VSCodeFileAccessor  -> 读写编辑器内存，感知未保存内容
```

### 11.3. 开发检查清单

新增文档操作功能时：

- 操作是否可能在编辑器环境中执行？
- 是否通过 `FileAccessor` 接口读写（而非直接 `fs.readFile`）？
- 写回时是否使用编辑器 API（而非直接 `fs.writeFile`）？
- 偏移量计算是否基于正确的文档内容（编辑器内存 vs 磁盘）？

