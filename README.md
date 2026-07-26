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
| @cmtx/cli                                      | [![npm version](https://img.shields.io/npm/v/@cmtx/cli.svg)](https://www.npmjs.com/package/@cmtx/cli)                                                                           |
| @cmtx/mcp-server                               | [![npm version](https://img.shields.io/npm/v/@cmtx/mcp-server.svg)](https://www.npmjs.com/package/@cmtx/mcp-server)                                                             |
| cmtx-vscode                                    | [![npm version](https://img.shields.io/npm/v/cmtx-vscode.svg)](https://www.npmjs.com/package/cmtx-vscode)                                                                       |

---

## What is CMTX?

CMTX is a pnpm workspace monorepo providing out-of-the-box Markdown document processing capabilities.

**Core capabilities:**

| Capability                    | Description                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| **Asset Pipeline**            | Image extraction, upload, transfer, download, removal + smart deduplication + reference replacement |
| **Metadata Management**       | YAML frontmatter parse/update/delete, heading extraction, auto-generated ID/date/updated fields     |
| **Content Transforms**        | Section numbering, heading promotion, text replacement, image format conversion (Markdown ↔ HTML)   |
| **Cross-Platform Adaptation** | Adapt Markdown to different platform formats via rule engine + presets                              |
| **Rule Engine**               | Programmable content transform pipeline with preset orchestration                                   |
| **Encrypted Asset IDs**       | NIST SP 800-38G FF1 format-preserving encryption, optional Luhn check digit                         |
| **Pre-signed URLs**           | Auto-generated temporary access links for private bucket images in editors                          |
| **AI Agent Integration**      | MCP Server for Claude, Cursor, and other AI agents to manage Markdown assets                        |

**Delivery channels:**

| Channel               | Description                                             |
| --------------------- | ------------------------------------------------------- |
| **npm libraries**     | `@cmtx/core`, `@cmtx/asset`, etc. — import in your code |
| **CLI**               | `@cmtx/cli` — batch processing from the command line    |
| **VS Code Extension** | `cmtx-vscode` — visual operations in the editor         |
| **MCP Server**        | `@cmtx/mcp-server` — connect to AI agents               |

---

## Quick Start

### CLI

```bash
# Install globally
npm install -g @cmtx/cli

# Scan and analyze images in docs
cmtx analyze images ./docs

# Upload local images to cloud storage
cmtx image upload ./docs --provider aliyun-oss --region oss-cn-hangzhou --bucket my-bucket

# Publish with a preset
cmtx publish ./article.md --preset my-blog --to-dir ./output

# Format images in a document
cmtx format ./article.md --to html --width 800

# Manage section numbers
cmtx section-numbers add ./article.md
cmtx section-numbers remove ./article.md

# Pack / unpack document with assets
cmtx pack ./article.md
cmtx unpack ./archive.zip
```

See `docs/i18n/zh-Hans/cli/USR-002-commands-reference.md` for the full command reference.

### VS Code Extension

Search for "CMTX" in the VS Code marketplace. Supports image upload/download, resize, format conversion, and platform adaptation via GUI. Keyboard shortcuts: `Ctrl+Shift+H` toggle format, `Ctrl+Up`/`Ctrl+Down` zoom.

### AI Agent Integration (MCP)

```json
{
    "mcpServers": {
        "cmtx": {
            "command": "npx",
            "args": ["-y", "@cmtx/mcp-server"]
        }
    }
}
```

Once configured, AI agents can scan Markdown files, upload images to cloud storage, update references, and clean up unused assets.

### As an npm Library

```typescript
import { filterImages, updateImageRefs } from "@cmtx/core";
import { createAdapter } from "@cmtx/storage";
import { ConfigBuilder } from "@cmtx/asset/upload";
```

---

## Package Overview

| Package                                                                                                           | Description                                                                        |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [@cmtx/core](docs/i18n/en/core/README.md)                                                                         | Markdown text processing core: image parse/replace, frontmatter, section numbering |
| [@cmtx/asset](docs/i18n/en/asset/README.md)                                                                       | Asset pipeline: upload, transfer, download, remove, config loading, ID generation  |
| [@cmtx/rule-engine](docs/i18n/en/rule-engine/README.md)                                                           | Rule engine, content transforms, metadata, cross-platform adaptation               |
| [@cmtx/ai](docs/i18n/en/ai/README.md)                                                                             | AI capabilities: slug generation, agent orchestration                              |
| [@cmtx/autocorrect-wasm](docs/i18n/en/autocorrect-wasm/README.md)                                                 | Text autocorrection via WebAssembly                                                |
| [@cmtx/storage](docs/i18n/en/storage/README.md)                                                                   | Cloud storage adapters (Aliyun OSS, Tencent COS)                                   |
| [@cmtx/template](docs/i18n/en/template/README.md)                                                                 | Template rendering engine                                                          |
| [@cmtx/fpe-wasm](docs/i18n/en/fpe-wasm/README.md)                                                                 | NIST SP 800-38G FF1 format-preserving encryption (WASM)                            |
| [@cmtx/markdown-it-presigned-url](docs/i18n/en/markdown-it-presigned-url/README.md)                               | Markdown-it pre-signed URL plugin (async signing + cache callback)                 |
| [@cmtx/markdown-it-presigned-url-adapter-nodejs](docs/i18n/en/markdown-it-presigned-url-adapter-nodejs/README.md) | Node.js signing adapter (OSS/S3 signer + LRU cache)                                |
| [@cmtx/cli](docs/i18n/en/cli/README.md)                                                                           | Command-line tool                                                                  |
| [@cmtx/mcp-server](docs/i18n/en/mcp-server/README.md)                                                             | MCP server for AI agent integration                                                |
| [cmtx-vscode](docs/i18n/en/vscode-extension/README.md)                                                            | VS Code extension                                                                  |

---

## Architecture

```
Layer 6: Application Layer (User-facing)
  @cmtx/cli  @cmtx/mcp-server  cmtx-vscode

Layer 5: Processing Layer
  @cmtx/rule-engine           — rule engine, content transforms, metadata

Layer 4: AI Capabilities
  @cmtx/ai                    — slug generation, agent orchestration

Layer 3: Business Orchestration
  @cmtx/asset                 — upload/transfer/download/remove pipeline, config management, ID generation

Layer 2: Tooling
  @cmtx/markdown-it-presigned-url*  — pre-signed URL plugin

Layer 1: Foundation
  @cmtx/core  @cmtx/template  @cmtx/storage  @cmtx/fpe-wasm  @cmtx/autocorrect-wasm
```

Dependencies are strictly unidirectional with no circular dependencies.

---

## Feature Matrix

| Domain                    | Capability                                                                  | Package                           |
| ------------------------- | --------------------------------------------------------------------------- | --------------------------------- |
| Image Parsing             | Extract Markdown/HTML images, filter by source/domain/path                  | `@cmtx/core`                      |
| Image Replacement         | Replace src/alt/title, supports Markdown and HTML syntax                    | `@cmtx/core`                      |
| Section Numbering         | Add / remove heading level numbers (add also strips existing numbers)       | `@cmtx/core`                      |
| Frontmatter               | Parse, inject, delete YAML frontmatter fields                               | `@cmtx/core`                      |
| Image Upload              | Upload to cloud storage, dedup, template naming                             | `@cmtx/asset`                     |
| Image Transfer            | Copy/move remote images between storage services                            | `@cmtx/asset`                     |
| Image Download            | Download remote images to local, domain filtering                           | `@cmtx/asset`                     |
| Safe Deletion             | Reference-checked deletion (trash/move/hard-delete)                         | `@cmtx/asset`                     |
| Config Management         | YAML config loading, env var substitution                                   | `@cmtx/asset`                     |
| ID Generation             | UUID / slug / counter / FF1 encrypted IDs                                   | `@cmtx/asset`                     |
| Cloud Storage             | Unified adapter (Aliyun OSS, Tencent COS)                                   | `@cmtx/storage`                   |
| Template Engine           | `{variable}` template rendering, Builder pattern                            | `@cmtx/template`                  |
| Rule Engine               | Extensible preset content transform system                                  | `@cmtx/rule-engine`               |
| Slug Generation           | AI-powered semantic slug generation                                         | `@cmtx/ai`                        |
| Text Correction           | CJK text autocorrection (WASM)                                              | `@cmtx/autocorrect-wasm`          |
| Cross-Platform Adaptation | Adapt Markdown to different formats via presets (WeChat preset implemented) | `@cmtx/rule-engine`               |
| Pre-signed URLs           | markdown-it async pre-signed URL generation                                 | `@cmtx/markdown-it-presigned-url` |
| MCP Server                | JSON-RPC 2.0 standard, direct AI agent invocation                           | `@cmtx/mcp-server`                |
| CLI                       | Full command-line interface                                                 | `@cmtx/cli`                       |
| VS Code Extension         | Integrated GUI, command palette, keyboard shortcuts                         | `cmtx-vscode`                     |

---

## Project Structure

```
cmtx-project/
├── packages/
│   ├── core/              # Markdown text processing
│   ├── asset/             # Asset pipeline (upload/transfer/download/remove)
│   ├── rule-engine/       # Rule engine + cross-platform adaptation
│   ├── ai/                # AI capabilities: slug, orchestration
│   ├── storage/           # Cloud storage adapters
│   ├── template/          # Template rendering
│   ├── fpe-wasm/          # Format-preserving encryption (WASM)
│   ├── autocorrect-wasm/  # Text autocorrection (WASM)
│   ├── cli/               # Command-line tool
│   ├── mcp-server/        # MCP server
│   ├── vscode-extension/  # VS Code extension
│   ├── markdown-it-presigned-url/          # Pre-signed URL plugin
│   └── markdown-it-presigned-url-adapter-nodejs/  # Signing adapter
├── docs/                  # Documentation
└── scripts/               # Build and release scripts
```

---

## Tech Stack

| Category        | Technology | Version |
| --------------- | ---------- | ------- |
| Language        | TypeScript | ^6.0    |
| Package Manager | pnpm       | 10      |
| Build           | tsdown     | ^0.22   |
| Test            | Vitest     | ^4.1    |
| Lint            | Oxlint     | ^1.69   |
| Format          | Oxfmt      | ^0.54   |

All packages are written in strict ESM with NodeNext module resolution. Build output includes both ESM (`.mjs`) and CJS (`.cjs`) formats.

---

## Development

### Prerequisites

- Node.js >= 22
- pnpm >= 10

### Local Development

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
pnpm typecheck
```

### Module System

All packages are written in strict ESM. Build output includes both ESM (`.mjs`) and CJS (`.cjs`) formats.

---

## Documentation

- [中文文档](docs/i18n/zh-Hans/README.md)

## License

Apache 2.0
