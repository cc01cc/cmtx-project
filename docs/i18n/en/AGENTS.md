# CMTX English Documentation

**English documentation is partially synchronized from zh-Hans (Chinese).**

## Translation Status

| Directory | README | USR | DEV | API | CFG |
|-----------|--------|-----|-----|-----|-----|
| root (zh-Hans root docs) | ✅ README.md | — | ⚠️ 缺 DEV-016 | — | ❌ CFG-001 未译 |
| cli/ | ✅ | ✅ USR-001~004 | ✅ DEV-001 | — | — |
| core/ | ✅ | — | — | ✅ 3 个（frontmatter 已补） | — |
| storage/ | ✅ | — | — | ✅ 2 个 | — |
| asset/ | ✅ | — | — | ✅ 2 个 | — |
| rule-engine/ | ✅ | — | — | ✅ 2 个 | — |
| template/ | ✅ | — | — | ✅ 1 个 | — |
| fpe-wasm/ | ✅ | — | — | ✅ 1 个 | — |
| autocorrect-wasm/ | ✅ | — | — | ✅ 1 个 | — |
| markdown-it-presigned-url/ | ✅ | — | — | ✅ 1 个 | — |
| markdown-it-presigned-url-adapter-nodejs/ | ✅ | — | — | — | — |
| ai/ | ✅ | — | — | ✅ 1 个 | — |
| mcp-server/ | ✅ | ✅ USR-001~004 | — | — | — |
| vscode-extension/ | ✅ | ✅ USR-001/002 | ✅ 5 个（与 zh-Hans 同名） | — | — |

- ✅ = translated
- ⚠️ = 部分缺失（见注）
- ❌ = not yet translated (planned)
- — = not applicable (application layer has no API docs, etc.)

## Contributing

To translate a document, create the corresponding `.md` file with `lang: en` in its frontmatter.
The directory structure mirrors `docs/i18n/zh-Hans/`.
