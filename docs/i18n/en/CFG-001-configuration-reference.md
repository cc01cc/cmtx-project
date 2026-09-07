---
title: CFG-001 - Configuration Reference
lang: en
---

# CFG-001: Configuration Reference

> This document is the single source of truth for CMTX configuration. All application layer documents (CLI, VS Code, MCP Server) reference this document for configuration sections.
> When adding new environment variables or configuration fields, only modify this file and the corresponding code implementation.

## 1. Environment Variables

Credentials are read from the YAML config file first, falling back to environment variables when not configured.

### 1.1. Alibaba Cloud OSS

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CMTX_ALIYUN_ACCESS_KEY_ID` | Yes | - | RAM user AccessKey ID |
| `CMTX_ALIYUN_ACCESS_KEY_SECRET` | Yes | - | RAM user AccessKey Secret |
| `CMTX_ALIYUN_BUCKET` | Yes | - | OSS Bucket name |
| `CMTX_ALIYUN_REGION` | No | `oss-cn-hangzhou` | OSS region |

### 1.2. Tencent Cloud COS

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CMTX_TENCENT_SECRET_ID` | Yes | - | Cloud API SecretId |
| `CMTX_TENCENT_SECRET_KEY` | Yes | - | Cloud API SecretKey |
| `CMTX_TENCENT_BUCKET` | Yes | - | COS Bucket (format `bucketname-appid`) |
| `CMTX_TENCENT_REGION` | No | `ap-guangzhou` | COS region |

### 1.3. AI Provider

| Variable | Required | Description |
|----------|----------|-------------|
| `CMTX_DEEPSEEK_API_KEY` | No | DeepSeek API Key (used when `ai.models.*.provider: deepseek`) |
| `CMTX_QWEN_API_KEY` | No | Alibaba Cloud Qwen API Key (used when `ai.models.*.provider: alibaba`) |

### 1.4. FBE Encryption Key

| Variable | Required | Description |
|----------|----------|-------------|
| `CMTX_FBE_KEY` | No | FPE encryption key for ID generation (default for `frontmatter-id.ff1.encryptionKey`) |

### 1.5. `.env` Auto-Loading

When loading `cmtx.config.yaml` / `.cmtx/config.yaml`, CMTX **automatically reads** nearby `.env` files so `${ENV_VAR}` in config resolves without a manual `export`. This is provided by the shared `@cmtx/asset/config` component used by both the CLI and the VS Code extension.

**Load order** (parent first, config directory last; later values win):

1. When the config file lives in `.cmtx/`: `<parent of .cmtx>/.env`
2. `<config directory>/.env` (e.g. `.cmtx/.env`, or the directory of a root `cmtx.config.yaml`)

**Priority** (high → low):

```
process.env (shell/CI injection) > .cmtx/.env > project-root .env > ${VAR:-default} / warning
```

`.env` files are fallback only and never override variables already present in `process.env`.

**Syntax**: `#` comments and blank lines; optional `export ` prefix; `KEY=VALUE`; optional double quotes (stripped); `KEY=` (empty value). Inline comments and nested `${VAR}` expansion inside `.env` values are not supported.

> **Security**: `.env` files contain plaintext credentials. Make sure they are ignored by `.gitignore` and never committed.

### 1.6. `.env` Applicability Matrix

`.env` only takes effect inside the config-file loading path. Paths that bypass `ConfigLoader` can only use CLI arguments and `process.env`:

| Caller path | Config file | `.env` applies | Credential sources (high → low) |
|---------|---------|-----------|----------------------|
| CLI (with config file, incl. auto-discovery) | ✅ | ✅ | Explicit CLI args > `process.env` > `.cmtx/.env` > project-root `.env` > `${VAR:-default}` |
| CLI (no-config-file fallback) | ❌ | ❌ | CLI args (`--provider/--region/--bucket`) > matching `process.env` (incl. `SOURCE_*/TARGET_*` dual-side vars) |
| MCP `upload` tools | ✅ when a file exists | ✅ when a file exists | JSON-RPC args > `process.env` > config file (incl. `.env`) |
| MCP transfer tools | ❌ | ❌ | args > `SOURCE_*/TARGET_*` env vars |
| VS Code extension | ✅ (workspace `.cmtx/config.yaml`) | ✅ | Same as CLI with-config-file row |
| Integration tests | ❌ (reads `TEST_CMTX_*`) | ❌ | `TEST_CMTX_*` env vars or `tests/integration/config.jsonc` |

Notes:

- `--provider` only takes effect in the no-config-file fallback; with a config file, the file's `adapter` wins.
- `createCredentials(provider, config)` (`@cmtx/storage` direct library use) falls back as: explicit `config` fields > `process.env.CMTX_*`. It never reads any `.env` file.
- An unset `${VAR}` without default resolves to an empty string and then fails fast with a "missing credentials" error naming the variable (the placeholder text is never sent as a credential).

## 2. Credential Resolution Flow

```
1. config.accessKeyId / config.secretId (values from YAML config file)
2. CMTX_ALIYUN_ACCESS_KEY_ID / CMTX_TENCENT_SECRET_ID (environment variables)
3. Built-in defaults (region, etc.)
```

Error when any of the three fields (key/secret/bucket) is missing.

> **Note**: Config items `upload` and `resize` are deprecated and removed from the top level. Their configuration has been migrated to `rules.upload-images` and `rules.resize-image`. The `upload.delete` config item has been removed.

## 3. YAML Configuration Reference

> The YAML below shows default values within each section. When an entire optional section (`presignedUrls`, `rules`, `presets`) is not configured, the corresponding feature is disabled.
> The template generated by `cmtx config init` only contains essential configuration. Fields not in this template do not lose default behavior.

### Storage pool concepts

- `storages` is a pool. Each child key is a **storage ID**, such as `default`, `blog-oss`, or `tencent-cos`.
- `adapter` is the actual cloud storage type. Supported values are `aliyun-oss` and `tencent-cos`.
- `default` is only a conventional storage ID, not a Provider and not a special cloud vendor. Upload rules without `useStorage` fall back to `default`.
- Multiple providers are configured as multiple storage IDs; they are not written as an array inside one `default` entry.

For YAML configuration, use `adapter` as the authoritative storage type field and omit `provider`. The optional `provider` type field is retained for compatibility, but the current YAML loader does not preserve it; runtime selection is still determined by `adapter`.

```yaml
# yaml-language-server: $schema=./config.schema.json
version: v2                       # Config version (currently v2)

# ============================
# Storage pool (required)
# ============================
storages:
  default:                        # Storage ID; default rules reference it
    adapter: aliyun-oss           # Actual provider: aliyun-oss | tencent-cos
    config:
      region: oss-cn-hangzhou     # Region (e.g., oss-cn-hangzhou, ap-guangzhou)
      bucket: "${CMTX_ALIYUN_BUCKET}"          # Bucket name; supports env var reference
      accessKeyId: "${CMTX_ALIYUN_ACCESS_KEY_ID}"
      accessKeySecret: "${CMTX_ALIYUN_ACCESS_KEY_SECRET}"

  # Optional second storage; it is used only when a rule selects useStorage: tencent-cos
  # tencent-cos:
  #   adapter: tencent-cos
  #   config:
  #     region: ap-guangzhou
  #     bucket: "${CMTX_TENCENT_BUCKET}"
  #     secretId: "${CMTX_TENCENT_SECRET_ID}"
  #     secretKey: "${CMTX_TENCENT_SECRET_KEY}"

# ============================
# Presigned URL config (optional; if entire block is not configured, presigned URL feature is disabled)
# Sub-fields only take effect when presignedUrls exists
# ============================
presignedUrls:
  expire: 600                     # Signature expiration time in seconds
  maxRetryCount: 3                # Max retry count on signature failure
  imageFormat: all                # Image format scope: markdown | html | all
  domains:                        # Domain list requiring signature processing
    - domain: example.com         # Domain, default example.com
       useStorage: default         # Reference a storage ID (required)
      forceHttps: false           # Force HTTPS for presigned URL generation

# ============================
# AI config (optional; if entire block is not configured, AI features are disabled)
# ============================
ai:
  models:
    deepseek-v4-flash:              # Custom model ID, referenced by rule via useModel
      provider: deepseek            # deepseek | alibaba | openai-compatible
      model: deepseek-v4-flash      # Actual model name
      apiKey: "${CMTX_DEEPSEEK_API_KEY}" # Supports env var reference
      baseURL: ""                   # Optional, custom API endpoint (OpenAI compatible mode)
      timeout: 30000                # Optional, timeout (ms)
      maxRetries: 3                 # Optional, retry count
  defaultModel: deepseek-v4-flash   # Optional; when not specified, rule must explicitly specify useModel

# ============================
# Global Rules default parameters (optional; if entire block is not configured, all rules use code built-in defaults)
# When a preset rule does not specify config, defaults from here are used
# ============================
rules:
  # Text processing
  strip-frontmatter: {}           # Remove YAML frontmatter
  promote-headings:
    levels: 1                     # Promote N heading levels (H2->H1, H3->H2)
  text-replace:
    match: ""                     # Regex match pattern
    replace: ""                   # Replacement text, supports $1 capture groups
    flags: "gm"                   # Regex flags: g(global) m(multiline) i(case-insensitive)

  # Image processing
  convert-images:
    convertToHtml: false          # true=Markdown to HTML img tag; false=reverse conversion

  # Image upload (optional; if entire block is not configured, upload feature is disabled)
  upload-images:
    imageFormat: markdown         # Output format: markdown | html
    concurrency: 5                # Concurrent uploads
    namingTemplate: "{timestamp}-{name}.{ext}"  # Remote file naming template
    auto: false                   # Auto upload (watch file changes)
    conflictStrategy: skip        # Conflict strategy: skip (keep remote) | overwrite (overwrite with local)
     useStorage: default           # Select one upload target storage ID; one run does not auto-mix providers
    prefix: ""                    # Remote path prefix, e.g., blog/images/
    domain: ""                    # Custom domain (optional), URL replaced with this domain after upload, e.g., cdn.example.com
    replace:                      # Field replacement template (modify image reference attributes after upload)
      fields:
        src: "{cloudSrc}"         # Image path replacement template
        alt: "{originalAlt}"      # Alt text replacement template

  # Image resize (optional; if entire block is not configured, resize feature is disabled)
  resize-image:
    widths: [360, 480, 640, 800, 960, 1200]   # Available resize widths (renamed from availableWidths since v0.5)
    # Server-side resize domain config (optional)
    # For matched domains, URL parameters let OSS/COS return resized images; for unmatched, client img attributes are used
    # provider: aliyun-oss | tencent-cos
    # Reference docs:
    #   Alibaba Cloud OSS image resize: <https://help.aliyun.com/zh/oss/user-guide/resize-images-4>
    #   Tencent Cloud COS image resize: <https://cloud.tencent.com/document/product/460/36540>
    # domains:
    #   - domain: bucket.oss-cn-hangzhou.aliyuncs.com
    #     provider: aliyun-oss

  # Image compression (optional; if entire block is not configured, compression feature is disabled)
  # Requires sharp: pnpm add sharp
  # CLI standalone: cmtx image compress ./images/ --quality 80
  # Auto-compress on upload: upload pipeline reads this config, auto-compresses before upload
  compress-image:
    quality: 80                   # Compression quality 1-100
    format: original              # Output format: original (keep original) | jpeg | png | webp | avif
    preserveMetadata: false       # Whether to preserve EXIF metadata (false=remove, reduces file size)

  # Section numbering
  add-section-numbers:
    minLevel: 2                   # Starting heading level
    maxLevel: 6                   # Maximum heading level
    startLevel: 2                 # Starting level
    separator: "."                # Number separator (e.g., "1.1.")
  remove-section-numbers: {}      # Remove section numbers

  # Metadata / Frontmatter
  frontmatter-title:
    headingLevel: 1               # Extract heading at specified level to frontmatter.title
  frontmatter-date:
    fieldName: date               # Date field name
  frontmatter-updated:
    fieldName: updated            # Updated date field name
  frontmatter-id:
    template: "{counter_global}"  # ID generation template: {counter_<id>} / {ff1} / {sha256_N} / {md5_N} / {sha1_N} / {uuid}
    fieldName: "id"              # Field name for ID written to frontmatter
    prefix: ""                   # Final ID prefix, appended to the beginning of rendered result
    counter:                     # Counter config, key is counter id
      global:
        length: 6                # ID length (default 6)
        radix: 36                # Radix 2-36 (default 36)
    ff1:                         # Only effective when template contains {ff1}
      useCounter: "global"       # Referenced counter id
      encryptionKey: ""          # FPE encryption key
      withChecksum: false        # Whether to add Luhn checksum
      length: 6                  # Output length (default inherits from counter config)
      radix: 36                  # Radix 2-36 (default inherits from counter config)

  # Frontmatter slug
  # Note: transform strategy filters characters via [^a-z0-9-],
  # CJK (Chinese and other non-ASCII characters) are completely removed, not pinyin-converted.
  # For Chinese titles, use ai strategy or future extension support.
  frontmatter-slug:
    strategy: transform            # transform | extract | ai
    transform:                     # Effective when strategy=transform
      fromField: title             # Source field
      separator: "-"               # Separator
      lowercase: true              # Convert to lowercase
      maxLength: 80                # Max length
    extract:                       # Effective when strategy=extract
      fromField: title             # Source field directly copied to slug
    ai:                            # Effective when strategy=ai
      useModel: deepseek-v4-flash  # AI model ID (must be configured in ai.models)

  # Frontmatter field mapping
  frontmatter-map:
    mappings:                      # Field mapping list
      - from: title               # Source field
        to: heading              # Target field
      - from: date
        to: created_at
    add: true                     # Whether to add missing fields

  # Frontmatter validation
  frontmatter-validate:
    required: []                  # Required field list
    types: {}                     # Field type validation

  # Text autocorrection
  autocorrect:
    configPath: ".autocorrectrc"
    strict: false

  # Image download (optional; if entire block is not configured, download feature is disabled)
  download-images:
     useStorage: default           # Default download/private-storage adapter; domains can map by hostname
    namingTemplate: "{name}.{ext}" # Local save naming template
    concurrency: 5                # Concurrent downloads
    overwrite: false              # Whether to overwrite existing files
    # domains:                  # Multi-source storage mapping (optional)
    #   - domain: example.com
    #     useStorage: default

  # Clean up unreferenced images (optional; if entire block is not configured, cleanup feature is disabled)
  # Scans baseDirectory for orphan images not referenced by any Markdown file, batch cleanup
  cleanup-images:
    strategy: trash                # Delete strategy: trash | move | hard-delete
    force: false                   # Force delete (skip reference check)
    trashDir: ""                   # Move strategy target directory (optional, default system recycle bin)
    baseDirectory: ""              # Optional, default application root directory
                                   # Absolute path /path/to/workspace
                                   # Relative path ./images (relative to application root)

  # Safe image deletion (optional; if entire block is not configured, delete feature is disabled)
  # Specified image path → safety check (reference detection) → safe delete, supports batch
  delete-image:
    strategy: trash                # Delete strategy: trash | move | hard-delete
    removeFromMarkdown: true       # Remove markdown from referencing Markdown files
    force: false                   # Force delete (skip reference check)
    trashDir: ""                   # Move strategy target directory (optional, default system recycle bin)

  # Image transfer (optional; if entire block is not configured, transfer feature is disabled)
  # Used for cross-storage copy/move images (e.g., from private storage to CDN storage)
  transfer-images:
    targetStorage:                # Target storage config
      useStorage: default         # Reference storages config
      domain: ""                  # Custom domain (optional), URL replaced with this domain after transfer
     sourceStorages:               # Source list (optional, hostname matching; some TransferService paths still use the first source)
      # - domain: old-cdn.example.com  # Source URL domain (for matching)
      #   useStorage: source-1          # Reference storages config
    namingTemplate: "{name}.{ext}" # Target storage naming template
    prefix: ""                    # Target storage path prefix
    deleteSource: false           # Whether to delete source file (true=move, false=copy)
    concurrency: 5                # Concurrent transfers
    maxConcurrentDownloads: 5     # Download concurrency control (optional)
    tempDir: ""                   # Temp directory (optional, default system temp directory)
    overwrite: false              # Whether to overwrite target file (optional)

# ============================
# Presets (optional; if entire block is not configured, no preset workflows available)
# Preset is an ordered rule list for running multiple processing steps at once
# Format: can be a simple rule ID list, or with custom config
# ============================
presets:
  # Simple list format
  blog:
    - strip-frontmatter
    - promote-headings
    - add-section-numbers
    - upload-images

  # Custom config format
  custom-example:
    name: "Custom Example"          # Preset name
    steps:                          # Rule step list
      - id: text-replace
        config:
          match: 'TODO:\s*(.+)'
          replace: '[TODO] $1'
          flags: "gm"
      - id: upload-images
```

## 4. Config Template

Run `cmtx config init` to generate an initial configuration file. The template only contains essential configuration. Refer to this document for complete fields.

## 5. Maintenance Guide

### 5.1. Config Naming Conventions

Config files use a layered naming convention:

| Level | Style | Example |
|-------|-------|---------|
| Top-level section key | camelCase | `storages`, `presignedUrls`, `defaultModel` |
| Rule ID (keys under `rules`) | kebab-case | `upload-images`, `resize-image`, `add-section-numbers` |
| Rule embedded fields | camelCase | `namingTemplate`, `conflictStrategy`, `useStorage`, `convertToHtml` |
| TypeScript interface fields | camelCase (same as YAML fields) | `namingTemplate`, `conflictStrategy` |

**Design principle**: Structural fields use camelCase (mapping TypeScript interfaces), Rule IDs use kebab-case (user-facing YAML identifiers, better readability). Rule IDs are hardcoded by code (`rule.id`), users cannot customize them.

**When adding a new Rule**: Rule ID must be kebab-case, corresponding TypeScript type name maintains same word order as PascalCase (e.g., `compress-image` → `CompressImageOptions`).

### 5.2. Adding Environment Variables

1. Add reading logic in `packages/storage/src/credentials.ts`
2. Add entry in this document's environment variable table

No changes needed to any application layer documents (CLI / VS Code / MCP).

### 5.3. Adding YAML Config Fields

1. Add type definition and `DEFAULT_CONFIG` default value in `packages/asset/src/config/types.ts`
2. Add annotated field in the YAML reference section of this document

No changes needed to any application layer documents.
