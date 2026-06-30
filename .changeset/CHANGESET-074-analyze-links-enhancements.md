---
"@cmtx/cli": minor
---

`analyze links` 新增三个选项：

- `--skip-code-blocks`：跳过 fenced/indented/inline code 中的链接与图片引用
- `--resolve-anchors`：按 github-slugger 规则校验 heading anchor（支持同文档与跨文件）
- `--project-root`：本地路径按当前文件解析失败时回退到项目根，默认 `process.cwd()`

同时 `lint:links` 已启用 `--skip-code-blocks --resolve-anchors --project-root .`。
