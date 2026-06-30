---
title: DEV-010 - Document Layout and Frontmatter Requirements
lang: en
---

# DEV-010: Document Layout and Frontmatter Requirements

## 1. Document Location Overview

All public documentation is centralized under `docs/i18n/{lang}/`. Each `packages/*/README.md` must use a symlink pointing to the source file under `docs/i18n/`, rather than storing an independent copy directly.

```bash
# When an English version exists, symlink to the English version (npm/GitHub default display)
packages/core/README.md → ../../docs/i18n/en/packages/core/README.md

# When no English version exists, symlink to the Chinese version
packages/ai/README.md → ../../docs/i18n/zh-Hans/ai/README.md
```

| Location                                  | File Type                         | lang value   |
| ----------------------------------------- | --------------------------------- | ------------ |
| `docs/i18n/{lang}/*.md`                   | DEV-NNN, CFG-001 (root documents) | zh-Hans / en |
| `docs/i18n/{lang}/{pkg}/*.md`             | Package docs (README, USR, DEV, INDEX, API) | zh-Hans / en |

**Non-public directories** (not subject to frontmatter standardization, but have their own metadata conventions):

| Directory                     | Reason                                            |
| ----------------------------- | ------------------------------------------------- |
| `plans/`                      | Plan documents, have their own PLAN metadata standard |
| `internal/`                   | Internal development output                        |
| `.github/`, `.kilo/`          | Agent configuration                                |
| `packages/*/AGENTS.md`        | AI Agent guide                                    |
| `packages/*/CHANGELOG.md`     | Changelog, has its own format                     |
| `.changeset/`                 | Changeset files                                   |
| `docs/typedoc/`               | TypeDoc auto-generated API reference (temporary, not primary docs) |

## 2. Unified Frontmatter Schema

All public documents must use the following unified frontmatter schema:

```yaml
---
title: "Document Title"                # text, required. Display title
lang: en                                # text, required. BCP 47 language tag
---
```

### 2.1. Frontmatter Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `title` | string | Yes | Document display title |
| `lang` | string | Yes | BCP 47 language tag |

### 2.2. lang Field

BCP 47 language tags, using script-based rather than region-based tags:

| Tag       | Meaning               | Use Case          |
| --------- | --------------------- | ----------------- |
| `zh-Hans` | Simplified Chinese (script) | Default language, locale-neutral |
| `en`      | English               | English translation |

## 3. Document Categories in LYJ

### 3.1. Category Enum Values (LYJ-specific)

| Value      | Scope                                | LYJ Sidebar Section     |
| ---------- | ------------------------------------ | ----------------------- |
| `guide`    | USR-* user guides, package READMEs   | Guide                   |
| `api`      | Hand-written API docs, INDEX.md, TypeDoc | API Reference       |
| `dev-guide`| DEV-* developer docs                 | Development             |
| `config`   | CFG-* configuration reference        | Configuration           |
| `adr`      | Architecture Decision Records        | Architecture Decisions  |

### 3.2. LYJ Rendering Exclusions

LYJ automatically excludes the following files, no frontmatter marking needed:

| Exclusion Rule       | Effect                      | Basis                      |
| -------------------- | --------------------------- | -------------------------- |
| `**/INDEX.md`        | All INDEX.md not rendered as pages | LYJ `excludePatterns` config |
| No frontmatter       | Skipped rendering           | LYJ `scan()` detection     |
| category not in LYJ `catOrder` | Skipped rendering   | LYJ `scan()` detection     |

`skip_doc_render` as a per-file override still works, but is not needed in normal circumstances. Only use it in rare cases where a file should be rendered but doesn't match the above rules.

> **Note**: The `adr/` directory is no longer stored under `docs/`. Architecture Decision Records (ADR) have been migrated to `internal/adr/` and do not participate in public doc rendering.

## 4. Reference

- `scripts/sync-readmes.sh` — manages package root README symlinks
- `PLAN-060` — `FrontmatterValue` type extension (number/boolean support)
