---
title: "VS Code Extension - Architecture"
lang: en
---

# VS Code Extension Architecture Explained

## 7. CMTX Extension Architecture Analysis

### 7.1. Current Component Distribution

| Component                            | Type           | Description             |
| ------------------------------------ | -------------- | ----------------------- |
| Commands (`upload`, `download` etc.) | Extension Host | Core functionality entry points |
| Status Bar                           | Native UI      | Display configuration status |
| Code Action Provider                 | Extension Host | Image code actions      |
| Markdown Preview Provider            | Webview        | Presigned URL preview   |

### 7.2. Architecture Evaluation

**Strengths**:

- Primarily uses lightweight components (Commands, Status Bar)
- Webview only used for necessary custom rendering (Markdown preview)
- Follows official performance recommendations

**Optional optimizations**:

- Consider adding a Tree View to display image resource list
- Could show document image overview in the Sidebar

### 7.3. Image Upload Entry Point Comparison

The system has 5 upload entry points, categorized by trigger method into **editor text-level** and **file-level**:

#### 7.3.1. Entry Point Overview

| # | Entry | Trigger Method | Scope | Implementation Path | How Editor Reference is Obtained | Supports Unsaved Editor? |
|---|-------|---------------|-------|--------------------|-------------------------------|--------------------------|
| 1 | `cmtx.image.upload` | Editor right-click -> CMTX submenu / `Ctrl+Shift+P` | **Selection** images | editor text -> rule -> `engine.executeRule("upload-images", { selection })` -> `editor.edit()` | `vscode.window.activeTextEditor` — directly returns current editor | **Yes** — reads `editor.document.getText()`, writes via `editor.edit()` |
| 2 | `cmtx.rule.upload-images` | `Ctrl+Shift+P` | Entire **editor document** | editor text -> rule -> `engine.executeRule("upload-images")` -> `editor.edit()` | `vscode.window.activeTextEditor` — same as above | **Yes** — same as above |
| 3 | `cmtx.explorer.uploadFile` | Explorer right-click `.md` file | Entire **file** | `FileAccessor` -> `publishAndReplaceFile` -> rule -> `FileAccessor.writeText` | `vscode.workspace.textDocuments.find(d => d.uri.fsPath === path)` — scans open documents | **Yes** — VSCodeFileAccessor probes if file is open |
| 4 | `cmtx.explorer.uploadDirectory` | Explorer right-click directory | All md in directory | `FileAccessor` -> `publishAndReplaceDirectory` -> rule -> batch write back | Same as above, probes per file | **Yes** — same as above |
| 5 | `cmtx upload` (CLI) | Command line | Single md file | `fs.readFile` -> `publishAndReplaceFile` -> `fs.writeFile` | None, CLI has no VSCode API | **N/A** |

#### 7.3.2. Two Ways to Obtain Editor Reference

**Entry points 1/2 (editor text-level)**:

Depends on `vscode.window.activeTextEditor` — directly obtains the current active editor. If the user hasn't opened a Markdown editor, the command errors out immediately.

```typescript
// executeRuleCommand -> validateMarkdownEditor
const editor = vscode.window.activeTextEditor;
if (!editor || editor.document.languageId !== "markdown") {
    showError("Please open a Markdown file first");
    return;
}
// Knows exactly "which file is currently being edited"
const context = {
    document: editor.document.getText(),    // Includes unsaved changes
    filePath: editor.document.uri.fsPath,
};
```

**Entry points 3/4 (file-level)**:

Receives `vscode.Uri` (file path passed from Explorer right-click); the file may not be open. Probes whether the file is open by scanning `vscode.workspace.textDocuments`.

```typescript
// VSCodeFileAccessor.readText
const doc = vscode.workspace.textDocuments
    .find(d => d.uri.fsPath === path);
if (doc) {
    return doc.getText();         // Editor in-memory version, includes unsaved changes
}
return fs.readFile(path, "utf-8"); // Disk version
```

Write back works similarly:

```typescript
// VSCodeFileAccessor.writeText
const doc = vscode.workspace.textDocuments
    .find(d => d.uri.fsPath === path);
if (doc) {
    const edit = new vscode.WorkspaceEdit();
    edit.replace(doc.uri, fullRange, newContent);
    await vscode.workspace.applyEdit(edit);  // Through VSCode edit engine
    return;
}
await fs.writeFile(path, content, "utf-8");
```

#### 7.3.3. FileAccessor Strategy Pattern

`FileAccessor` is an interface defined at the library layer (`@cmtx/asset`, `@cmtx/rule-engine`), decoupling "unsaved editor" handling from library logic:

```typescript
interface FileAccessor {
    readText(path: string): Promise<string>;
    writeText(path: string, content: string): Promise<void>;
}
```

| Environment | Implementation | readText | writeText |
|-------------|----------------|----------|-----------|
| VSCode      | `VSCodeFileAccessor` | Editor open -> `doc.getText()` : `fs.readFile` | Editor open -> `WorkspaceEdit.apply` : `fs.writeFile` |
| CLI         | `FsFileAccessor` | `fs.readFile` | `fs.writeFile` |

Entry points 1/2 do not go through `FileAccessor`; they use VSCode APIs directly at the VSCode application layer. Entry points 3/4/5 call library packages via `publishAndReplaceFile`, and those library functions only know the `FileAccessor` interface.

#### 7.3.4. Unified Upload Path

All entry points ultimately converge to `batchUploadImages`:

```
Entry 1/2 -> executeRuleCommand -> engine.executeRule("upload-images") -> assetService.uploadImagesInDocument -> batchUploadImages(sources) -> uploadSingleImage
Entry 3/4 -> publishAndReplaceFile -> engine.executeRule("upload-images") -> same                                      -> same
Entry 5   -> publishAndReplaceFile -> engine.executeRule("upload-images") -> same                                      -> same
```

The difference is: 1/2 handles file I/O at the VSCode application layer, while 3/4/5 handles it through `publishAndReplaceFile` and the injected `FileAccessor`.

```json
{
    "extensionKind": ["workspace"]
}
```

**Reason**:

- CMTX needs to access workspace files (Markdown files, images)
- Needs to perform file operations (upload, download)
- Matches the typical use case of a Workspace Extension

---

## 8. Best Practices

### 8.1. Choosing Extension Type

| Requirement                    | Recommended extensionKind                    |
| ------------------------------ | -------------------------------------------- |
| Needs access to workspace files| `["workspace"]`                              |
| Only needs local resources     | `["ui"]`                                     |
| Both                           | `["workspace", "ui"]` or `["ui", "workspace"]` |

### 8.2. Choosing UI Technology

| Principle                      | Description                   |
| ------------------------------ | ----------------------------- |
| **Prefer native UI first**     | Better performance, consistent style, familiar to users |
| **Only use Webview when necessary** | When fully custom UI is needed |

## 9. Extension Development in WSL2 / DevContainer Environments

### 9.1. Architecture Applicability

WSL2 and DevContainer are both **remote development scenarios**; the previous architecture explanation applies fully:

| Scenario                | Remote Type         | Extension Host Location        |
| ----------------------- | ------------------- | ------------------------------ |
| **Local Windows development** | No remote      | Local Extension Host           |
| **WSL2 development**    | Remote-WSL          | Extension Host in WSL2         |
| **DevContainer development** | Remote-Containers | Extension Host in container    |
| **Remote-SSH development** | Remote-SSH       | Extension Host on remote server|

### 9.7. CMTX Configuration

```json
{
    "extensionKind": ["workspace"]
}
```

**Reason**:

- CMTX needs to access Markdown files and images in the workspace
- In WSL2/DevContainer environments, these files are in the Linux filesystem
- Extension code needs to execute inside WSL2/DevContainer

### 9.8. Best Practices

| Suggestion                        | Description                                          |
| --------------------------------- | ---------------------------------------------------- |
| **Use VS Code API**               | `vscode.Uri`, `vscode.workspace.fs` handles cross-platform automatically |
| **Use Node.js cross-platform API**| `os.homedir()`, `path.join()`                        |
| **Avoid hardcoded paths**         | Use relative paths or configuration                  |
| **Consistent line endings**       | Use LF                                               |
| **Test on multiple environments** | Test on Windows and Linux in CI/CD                   |
| **Set correct extensionKind**     | Configure based on resource access requirements      |

## 10. F5 Debug Extension Architecture

### 10.1. Extension Development Host Concept

When you press F5 to start debugging, VS Code creates a new VS Code window called the **Extension Development Host**. This window loads the extension being developed.

### 10.4. Key Features

| Feature              | Description                                                    |
| -------------------- | -------------------------------------------------------------- |
| **UI Rendering**     | Each VS Code window has independent UI rendering locally on Windows |
| **VS Code Server**   | All VS Code windows in the same DevContainer share the same Server |
| **Extension Host**   | Each VS Code window has an independent Extension Host process  |
| **Debugging Support**| Development Host supports debugger attach via `--inspect-brk` parameter |

### 10.5. Design Advantages

| Advantage        | Description                                                    |
| ---------------- | -------------------------------------------------------------- |
| **Resource efficiency** | Shared Server reduces memory and CPU usage                |
| **Isolation**    | Independent Extension Host; Development Host crash does not affect original VS Code |
| **Debugging convenience** | Can debug extension code directly in the development environment |
| **Real-time testing** | Modify code and press F5 to test without reinstalling the extension |

### 10.6. Comparison with Local Development Mode

| Dimension                   | Local Development (no DevContainer) | DevContainer Development |
| --------------------------- | ----------------------------------- | ------------------------ |
| **Host VS Code UI**         | Local Windows                       | Local Windows            |
| **Dev Host UI**             | Local Windows                       | Local Windows            |
| **VS Code Server**          | None (not needed in local mode)     | Shared in DevContainer   |
| **Host Extension Host**     | Local Windows                       | DevContainer             |
| **Dev Extension Host**      | Local Windows                       | DevContainer             |

---

## 11. Notes: Editor Unsaved State

### 11.1. Problem

Files opened in the editor may have in-memory content that differs from the disk content (user edited but not saved). CMTX's image operations (upload, delete, transfer) need to read and modify document content and must account for this scenario.

Typical failure: User edits a document and performs upload without saving -> upload pipeline reads the old disk version -> selection offsets map to different content in the old version -> operation fails or produces incorrect results.

### 11.2. Solution: FileAccessor Interface

The `FileAccessor` interface abstracts document read/write operations. The VS Code extension uses the `VSCodeFileAccessor` implementation:

- `readText`: Prefer reading from editor memory (`editor.document.getText()`), fall back to disk
- `writeText`: Prefer writing via `WorkspaceEdit` (supports undo/redo), fall back to `fs.writeFile`

```
FileAccessor (Interface)
+-- FsFileAccessor      -> Reads/writes disk (CLI/MCP Server)
+-- VSCodeFileAccessor  -> Reads/writes editor memory, aware of unsaved content
```

### 11.3. Development Checklist

When adding new document operation features:

- Could the operation be performed in an editor environment?
- Does it read/write through the `FileAccessor` interface (rather than `fs.readFile` directly)?
- Does write-back use the editor API (rather than `fs.writeFile` directly)?
- Is offset calculation based on the correct document content (editor memory vs disk)?
