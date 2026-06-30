# CMTX English Documentation

**English documentation is partially synchronized from zh-Hans (Chinese).**

## Translation Status

| Directory | README | USR | DEV | API | CFG |
|-----------|--------|-----|-----|-----|-----|
| root (zh-Hans root docs) | ✅ README.md | — | ❌ | — | ❌ |
| cli/ | ✅ | ❌ | ❌ | — | — |
| core/ | ✅ | — | — | ❌ | — |
| storage/ | ✅ | — | — | ❌ | — |
| asset/ | ✅ | — | — | ❌ | — |
| rule-engine/ | ✅ | — | — | ❌ | — |
| template/ | ✅ | — | — | ❌ | — |
| fpe-wasm/ | ✅ | — | — | ❌ | — |
| autocorrect-wasm/ | ✅ | — | — | ❌ | — |
| markdown-it-presigned-url/ | ✅ | — | — | ❌ | — |
| markdown-it-presigned-url-adapter-nodejs/ | ✅ | — | — | — | — |
| ai/ | ✅ | — | — | ❌ | — |
| mcp-server/ | ✅ | ❌ | — | — | — |
| vscode-extension/ | ✅ | ❌ | ❌ | — | — |

- ✅ = translated
- ❌ = not yet translated (planned)
- — = not applicable (application layer has no API docs, etc.)

## Contributing

To translate a document, create the corresponding `.md` file with `lang: en` in its frontmatter.
The directory structure mirrors `docs/i18n/zh-Hans/`.
