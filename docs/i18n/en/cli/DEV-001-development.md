---
title: "CLI - Development Guide"
lang: en
---

# DEV-001: Development Guide

## 1. Development Invocation

When developing in the monorepo, you can invoke the CLI without global installation:

```bash
# Method 1: run directly with node
node packages/cli/dist/cli.mjs analyze ./docs

# Method 2: pnpm exec
pnpm -F @cmtx/cli exec -- cmtx image analyze ./docs

cmtx image analyze ./docs
```

Development mode (auto rebuild):

```bash
pnpm -F @cmtx/cli dev
```

## 2. CLI Parameter Naming and Format Conventions

All CLI command parameters must follow these naming and formatting rules.

### 2.1. Naming Consistency

CLI parameter names (kebab-case) and YAML configuration field names (camelCase) must satisfy a reversible mapping: **the word sequence after removing all hyphens must match the YAML field name**.

```yaml
# YAML configuration fields (camelCase)
upload:
  conflictStrategy: skip    # camelCase compound word
  prefix: ""                # single word

# CLI parameters (kebab-case)
--conflict-strategy skip    # removing hyphens = conflictStrategy ✅
--prefix ""                 # single word, directly matches
```

| CLI (kebab-case) | YAML field (camelCase) | Relationship |
|---|---|---|
| `--prefix` | `prefix` | Exact match |
| `--conflict-strategy` | `conflictStrategy` | kebab→camel conversion |
| `--output` | `output` | Exact match |

### 2.2. Parameter Ownership Layering

| Layer | Criteria | Examples |
|-------|----------|---------|
| CLI arguments | "May differ per run" (runtime decisions + frequently toggled) | `--provider`, `--bucket`, `--region`, `--prefix`, `--conflict-strategy` |
| YAML config | "Set once and forget" (project-level conventions, structural parameters) | `namingTemplate`, `replace.fields`, `imageFormat`, `delete` |

Configuration-level parameters must not be flattened into CLI arguments to keep CLI concise.

### 2.3. Parameter Format

| Rule | Example |
|------|---------|
| Use `--long-option` long format; single-letter short format is not the default | `--conflict-strategy` |
| Short aliases are optional, use a single letter | `-c` for `--config` |
| Value types must be explicitly declared: string / boolean / number / choice | `--provider aliyun-oss` |
| Boolean parameters use `--flag` form (no `--no-flag` at CLI layer) | `--verbose` |

### 2.4. Removing Deprecated Parameters

When deleting a parameter, remove it from builder, handler, type definitions, and documentation. Deprecated parameters must not remain in the builder long-term (to avoid misuse and code bloat).

### 2.5. Example: upload Command Parameter Table

```bash
cmtx upload <filePath> [options]
```

| Parameter | Alias | Type | Corresponding YAML Field | Description |
|-----------|-------|------|--------------------------|-------------|
| `--config` | `-c` | string | None | Configuration file path |
| `--provider` | `-p` | string | `storages.xxx.provider` | Cloud storage provider |
| `--region` | | string | `storages.xxx.config.region` | Storage region |
| `--bucket` | | string | `storages.xxx.config.bucket` | Storage bucket |
| `--prefix` | | string | `upload.prefix` | Remote path prefix |
| `--conflict-strategy` | | string | `upload.conflictStrategy` | Conflict handling strategy |
| `--verbose` | `-v` | boolean | None | Verbose output |
