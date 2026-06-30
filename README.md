<p align="center">
  <img src="https://github.com/cc01cc/cmtx-project/raw/develop/assets/logo-white-background.png" alt="CMTX Logo - seal script character 文 (wén)" width="120">
</p>

<p align="center">
  <strong>CMTX</strong> — Composable Markdown Toolkit
</p>

<p align="center">
  The logo features <strong>文</strong> (wén) — from Chinese, meaning "text" or "writing", rendered in traditional seal script (篆书).
</p>

<p align="center">
  Composable Markdown document processing toolkit: asset pipelines, content transforms, metadata management, cross-platform adaptation.<br>
  Use as an npm library, CLI batch processor, VS Code extension, or connect to AI agents via MCP Server.
</p>

---

[![License](https://img.shields.io/npm/l/@cmtx/core.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

| Package                                        | Version                                                                                                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| @cmtx/core                                     | [![npm version](https://img.shields.io/npm/v/@cmtx/core.svg)](https://www.npmjs.com/package/@cmtx/core)                                                                         |
| @cmtx/asset                                    | [![npm version](https://img.shields.io/npm/v/@cmtx/asset.svg)](https://www.npmjs.com/package/@cmtx/asset)                                                                       |
| @cmtx/rule-engine                              | [![npm version](https://img.shields.io/npm/v/@cmtx/rule-engine.svg)](https://www.npmjs.com/package/@cmtx/rule-engine)                                                           |
| @cmtx/ai                                       | [![npm version](https://img.shields.io/npm/v/@cmtx/ai.svg)](https://www.npmjs.com/package/@cmtx/ai)                                                                             |
| @cmtx/autocorrect-wasm                         | [![npm version](https://img.shields.io/npm/v/@cmtx/autocorrect-wasm.svg)](https://www.npmjs.com/package/@cmtx/autocorrect-wasm)                                                 |
| @cmtx/storage                                  | [![npm version](https://img.shields.io/npm/v/@cmtx/storage.svg)](https://www.npmjs.com/package/@cmtx/storage)                                                                   |
| @cmtx/template                                 | [![npm version](https://img.shields.io/npm/v/@cmtx/template.svg)](https://www.npmjs.com/package/@cmtx/template)                                                                 |
| @cmtx/fpe-wasm                                 | [![npm version](https://img.shields.io/npm/v/@cmtx/fpe-wasm.svg)](https://www.npmjs.com/package/@cmtx/fpe-wasm)                                                                 |
| @cmtx/markdown-it-presigned-url                | [![npm version](https://img.shields.io/npm/v/@cmtx/markdown-it-presigned-url.svg)](https://www.npmjs.com/package/@cmtx/markdown-it-presigned-url)                               |
| @cmtx/markdown-it-presigned-url-adapter-nodejs | [![npm version](https://img.shields.io/npm/v/@cmtx/markdown-it-presigned-url-adapter-nodejs.svg)](https://www.npmjs.com/package/@cmtx/markdown-it-presigned-url-adapter-nodejs) |

---

## What is CMTX?

CMTX is a pnpm workspace monorepo providing out-of-the-box Markdown document processing capabilities.

**Core capabilities:**

| Capability | Description |
|------------|-------------|
| **Asset Pipeline** | Image extraction, upload, transfer, download, removal + smart deduplication + reference replacement |
| **Metadata Management** | YAML frontmatter parse/update/delete, heading extraction, auto-generated ID/date/updated fields |
| **Content Transforms** | Section numbering, heading promotion, text replacement, image format conversion (Markdown ↔ HTML) |
| **Cross-Platform Adaptation** | Adapt Markdown to different platform formats via rule engine + presets |
| **Rule Engine** | Programmable content transform pipeline with preset orchestration |
| **Encrypted Asset IDs** | NIST SP 800-38G FF1 format-preserving encryption, optional Luhn check digit |
| **Pre-signed URLs** | Auto-generated temporary access links for private bucket images in editors |
| **AI Agent Integration** | MCP Server for Claude, Cursor, and other AI agents to manage Markdown assets |

**Delivery channels:**

| Channel | Description |
|---------|-------------|
| **npm libraries** | `@cmtx/core`, `@cmtx/asset`, etc. — import in your code |
| **CLI** | `@cmtx/cli` — batch processing from the command line |
| **VS Code Extension** | `cmtx-vscode` — visual operations in the editor |
| **MCP Server** | `@cmtx/mcp-server` — connect to AI agents |

## Quick Start

```bash
# Install
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Lint
pnpm lint
```

## Documentation

- [中文文档](docs/i18n/zh-Hans/README.md)

## License

Apache 2.0