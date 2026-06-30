---
title: DEV-008 - CHANGELOG and Changesets Guide
lang: en
---

# CHANGELOG and Changesets Guide

## 1. Overview

### 1.1. Core Principles

- **CHANGELOG only records user-visible changes**, not temporary modifications, intermediate refactoring states, or todos from internal development
- **Comparison baseline is the previous published version on main branch**, not the latest git commit or feature branch
- **Unified changeset mode**: all packages use changeset files for version management
- **Unified format on release**: the final CHANGELOG format is identical — a Chinese-first, English-second bilingual structure
- **Daily maintenance only requires Chinese**, English is added at release time — reducing daily maintenance burden

### 1.2. Package Mode

All packages uniformly use the **changeset** mode, including `cmtx-vscode`. No more dual-track distinction.

## 2. Format Standards

### 2.1. File Structure

Each package directory has a `CHANGELOG.md` file. After release, it uniformly adopts a **Chinese-first, English-second** bilingual structure. Before release, refine to the unified format following the process in Chapter 4.

### 2.2. Bilingual Standards

- File title uses bilingual naming: `# @cmtx/<name> 更新日志 / Changelog`
- Each version uses **Chinese-first, English-second** bilingual format, separated by `---`
- Chinese and English entries should correspond one-to-one, with consistent information
- Initial release version may omit `---`, but bilingual content must be complete

### 2.3. Title Conventions

| Location | Format | Description |
|----------|--------|-------------|
| File first line | `# @cmtx/<name> 更新日志 / Changelog` | Bilingual naming |
| Daily maintenance | No fixed title, driven by changeset | Create CHANGESET-XXX file, `changeset version` auto-generates on release |
| After release | `## [<version>] - <YYYY-MM-DD>` | Auto-replaced by script |

### 2.4. Change Types

| Type | Description | When to Use |
|------|-------------|-------------|
| `Added` | New features | New user-facing features, APIs, CLI commands |
| `Changed` | Existing feature changes | API behavior changes, internal refactoring without signature impact |
| `Deprecated` | Features about to be deprecated | Mark features for removal, include alternatives |
| `Removed` | Removed features | Actual removal of deprecated features |
| `Fixed` | Bug fixes | Fix any user-visible bug |
| `Security` | Security vulnerabilities | Security fixes (may include CVE numbers) |

### 2.5. Entry Writing Standards

> General Markdown formatting rules are in [DEV-010 Document Layout](./DEV-010-documentation-layout-and-frontmatter.md). This section only defines CHANGELOG-specific entry conventions.

- Each entry starts with `-`, no period at the end
- English entries capitalize the first letter; Chinese entries are written directly without quotes
- If the entry title is insufficient, indent additional details on a new line:

```markdown
### Added
- **ConfigAdapter**: Added `getMaxRetries()` method
    Returns the maximum retry count, default is 3, can be injected via constructor
```

- Entries are for CHANGELOG readers (package users), describing "what was done" and "why", not "how it was implemented"
- If a change requires a more detailed migration guide, write a brief note in the CHANGELOG and create a separate document for details

### 2.6. Content Prohibited from CHANGELOG

- WIP (Work in Progress) partial implementations
- Test-only changes (new/modified test cases)
- Doc-only changes (modified JSDoc, README)
- Config-only changes (modified CI, build config, lint rules)
- Internal refactoring with no API/behavior change
- Dependency version updates with no behavior change

## 3. Daily Maintenance Workflow

**Changesets** is a version management tool for solving monorepo version publishing problems. Its core idea is to record "change intent" in sync with "code commits", rather than recalling at release time. A changeset is a Markdown file (with YAML front matter) declaring which packages need publishing, the bump type, and the change description.

### 3.1. Changeset Mode

Do not maintain `[Unreleased]` in `CHANGELOG.md`. Drive it through changeset files. After completing a user-visible feature or fix, **immediately** create a changeset file:

```bash
NEXT_NUM=$(python3 .agents/skills/changeset-workflow/scripts/next-changeset-number.py .changeset)
```

Refer to the changeset-workflow skill for format.

**Do not directly edit CHANGELOG.md** — `changeset version` auto-generates CHANGELOG entries.

### 3.2. Determining Affected Packages

Determine based on which packages the changes affect:

- Modified `packages/core/src/filter.ts` -> affects `@cmtx/core`
- Modified `packages/rule-engine/src/index.ts` -> affects `@cmtx/rule-engine`
- Modified cross-package type definitions -> affects all affected packages

### 3.3. Comparison Baseline

Daily maintenance only needs to focus on the change scope during the current CHANGELOG writing period, i.e., changes since the last CHANGELOG update for that package, not the full diff from the previous published version.

## 4. Release Workflow

### 4.1. Changeset and CHANGELOG Relationship

| Dimension | CHANGELOG | Changeset |
|-----------|-----------|-----------|
| Maintainer | `changeset version` generates + developer refines | Developer manually |
| Content | Detailed feature descriptions (Chinese + English bilingual) | Brief version change description (Chinese) |
| Purpose | User-facing reading | Drives `changeset version` bump |
| At release | `release-changelog.mjs` adds date, developer refines titles and bilingual content | Consumed and deleted |

### 4.2. Post-release Format Unification

**The final published CHANGELOG format is completely identical**: Chinese-first, English-second bilingual structure, using standard Keep a Changelog category headings.

The goal of refinement is to bring CHANGELOG.md to this unified format. During refinement, **only modify CHANGELOG.md, not changeset files**.

**Do not delete version numbers.** Even if the auto-generated version entry by `changeset version` seems unhelpful, distill some content from commits to ensure every version number corresponds to substantive content. Deleting version numbers would cause CHANGELOG to diverge from `package.json`'s version.

### 4.3. Changeset Mode Refinement Steps

After executing `pnpm changeset version`, semi-finished auto-generated content appears in CHANGELOG.md. Refinement happens on CHANGELOG.md (**do not modify changeset files**):

- Delete `### Patch Changes` blocks containing **only** dependency updates (`- Updated dependencies [sha]`); these are not user-visible changes
- Rename `### Minor Changes` / `### Patch Changes` to standard Keep a Changelog types (`### Added` / `### Changed` / `### Fixed` etc.), based on actual change content; no mapping rules to remember
- Remove commit SHA prefixes (the `a539714:` part) from entries
- Expand entry content, splitting single-line summaries into multi-line complete descriptions

### 4.4. Shared Refinement Steps

All packages require the following three steps:

#### 4.4.1. Step 1: Verify Title Format and Date

Confirm version title format is `## [<version>] - YYYY-MM-DD`, aligned with the previous version's baseline.

#### 4.4.2. Step 2: Review Content Against git diff

Compare against the last actual published version to review current CHANGELOG content:

```bash
# Find the package's previous release tag
LAST_TAG=$(git tag --list '@cmtx/core/*' --sort=-v:refname | head -1)

# View src changes since last version
git diff "$LAST_TAG"...HEAD -- packages/core/src/ packages/core/package.json | head -100
```

Review points:
- Diff has changes but CHANGELOG doesn't record them -> **add missing entries**
- CHANGELOG records entries but diff has no evidence -> **delete fabricated entries** (may be intermediate commits that went a different route, changes that don't actually exist)
- Confirm all user-visible changes are covered

#### 4.4.3. Step 3: Add English Translation

After each Chinese section, use `---` separator and add the corresponding English version. English entries correspond one-to-one with Chinese entries.

### 4.5. Complete Example: Before and After Refinement

#### 4.5.1. Before: `changeset version` auto-generated

```markdown
# @cmtx/core 更新日志 / Changelog

## [0.4.0] - 2026-05-06

### Minor Changes

- a539714: frontmatter-id FF1 config decoupling and validation enhancement

  - `ff1` added optional `length`/`radix` fields, can independently override counter format config
  - `ff1.useCounter` now returns readable error for invalid counter IDs instead of silent fallback

- 862fc95: - ID generator refactor: multi-counter template-based ID generation, removed deprecated id-generate-rule
  - Counter service refactor: new `peek()`/`commit()` pattern for multi-counter state management
  - Added `frontmatter-slug` rule with transform/extract/ai three slug generation strategies
  - Integrated `@cmtx/ai` package for AI-driven slug generation
  - Added `transfer-images` rule for cross-storage image transfer
  - Service registry registers `TransferService` and `FrontmatterSlugRule`
  - `formatForPublish` updated for new template-based ID generation
  - Config type extensions: counter config, FF1 config, slug config, transfer config
  - frontmatter-id templating: `ff1` added optional `length`/`radix` fields, `useCounter` errors on invalid IDs instead of silent fallback
  - Counter format config moved from top-level to rule-level, simplified config structure

### Patch Changes

- Updated dependencies [862fc95]
- Updated dependencies [862fc95]
- Updated dependencies [862fc95]
- Updated dependencies [862fc95]
- Updated dependencies [862fc95]
  - @cmtx/asset@0.2.0-alpha.3
  - @cmtx/autocorrect-wasm@0.1.1-alpha.2
  - @cmtx/core@0.4.0-alpha.3
  - @cmtx/fpe-wasm@0.1.1-alpha.3
  - @cmtx/storage@0.1.1-alpha.3
  - @cmtx/template@0.2.0-alpha.3
```

#### 4.5.2. After: Refined (bilingual + standard categories, two changesets merged)

```markdown
# @cmtx/core 更新日志 / Changelog

## [0.4.0] - 2026-05-06

### Added

- **FF1 Config Decoupling**: frontmatter-id FF1 config decoupling with enhanced validation
  - Added optional `length`/`radix` fields to `ff1` for independent counter format config
  - `ff1.useCounter` now returns a readable error for invalid counter IDs
- **ID Generator Refactor**: Multi-counter template-based ID generation, removed deprecated id-generate-rule
- **Counter Service Refactor**: New `peek()`/`commit()` pattern for multi-counter state management
- **frontmatter-slug Rule**: Three slug strategies: transform, extract, and AI
- **transfer-images Rule**: Cross-storage image transfer support
- **Config Type Extensions**: Added counter, FF1, slug, and transfer configs

---

### Added

- **FF1 Config Decoupling**: Decoupled FF1 config with enhanced validation
  - Added optional `length`/`radix` fields to `ff1` for independent counter format config
  - `ff1.useCounter` now returns a readable error for invalid counter IDs
- **ID Generator Refactor**: Multi-counter template-based ID generation, removed deprecated id-generate-rule
- **Counter Service Refactor**: New `peek()`/`commit()` pattern for multi-counter state management
- **frontmatter-slug Rule**: Three slug strategies: transform, extract, and AI
- **transfer-images Rule**: Cross-storage image transfer support
- **Config Type Extensions**: Added counter, FF1, slug, and transfer configs
```

(Dependency update blocks removed, commit SHAs removed, `### Minor Changes` changed to `### Added`, entries split/merged by functionality.)

### 4.6. Additional Examples

<details>
<summary>Multiple changesets merged (same package)</summary>

Three changeset files:

```
CHANGESET-021-url-check.md:
---
"@cmtx/asset": minor
---
- URL existence check

CHANGESET-022-head-fallback.md:
---
"@cmtx/asset": patch
---
- HEAD fallback strategy

CHANGESET-023-batch-check.md:
---
"@cmtx/asset": minor
---
- Batch URL checking
```

After `changeset version` auto-merges, the developer refines to:

```markdown
## [0.3.0] - 2026-05-06

### Added

- **URL Existence Check**: Added `checkUrlExists()` function
- **Batch URL Checking**: Added `checkUrlExistsBatch()` function

### Fixed

- **HEAD Fallback Strategy**: Auto-fallback to GET + Range on 405/501

---

### Added

- **URL Existence Check**: Added `checkUrlExists()` function
- **Batch URL Checking**: Added `checkUrlExistsBatch()` function

### Fixed

- **HEAD Fallback Strategy**: Auto-fallback to GET + Range on 405/501
```

</details>

<details>
<summary>Breaking changes</summary>

```markdown
## [0.3.0] - 2026-05-06

### Breaking Changes

- **`uploadImage()` signature changed**: Second parameter changed from `options` to `config`
    Migration: Replace `{ timeout, retry }` with `{ strategy, maxRetries }`

---

### Breaking Changes

- **`uploadImage()` signature changed**: Second parameter changed from `options` to `config`
    Migration: Replace `{ timeout, retry }` with `{ strategy, maxRetries }`
```

</details>

### 4.7. Pre-publish Validation: Compare with git diff

**This is the most important validation step before publishing.** CHANGELOG content must be verified against actual code changes.

```bash
# 1. Find the package's previous release tag
LAST_TAG=$(git tag --list '@cmtx/core/*' --sort=-v:refname | head -1)

# 2. View src changes since last version
git diff "$LAST_TAG"...HEAD -- packages/core/src/ packages/core/package.json | head -100

# 3. View specific added/removed functions and exports
git diff "$LAST_TAG"...HEAD -- packages/core/src/index.ts
```

Verification checklist:

- [ ] All entries in CHANGELOG (or changeset) have corresponding evidence in git diff
- [ ] No "fabricated entries" (changes that don't exist in diff)
- [ ] No user-visible changes omitted (added/removed export functions, API signature changes, breaking changes)
- [ ] Removed public APIs/types must be recorded in `### Removed`
- [ ] Internal refactoring (implementation changes only, no export signature changes) not written to CHANGELOG
- [ ] Test files only, JSDoc, lint config, CI config changes not written to CHANGELOG

### 4.8. Complete Release Command Chain

```bash
# Version calculation (auto-triggers CHANGELOG version title date addition)
pnpm changeset version

# Refine CHANGELOG (delete dependency update blocks + rename category titles + remove commit SHAs + expand entries)
# Review content completeness (compare git diff, add missing, delete fabricated entries)
# Add English translation

# Validate build
pnpm prepublish:validate

# Commit & publish
git add -A
git commit -m "Release v<version>"
pnpm changeset publish
git push --follow-tags
```

## 5. CMTX Changesets Configuration

### 5.1. Current config.json

```json
{
    "$schema": "https://unpkg.com/@changesets/config@3.1.4/schema.json",
    "changelog": "@changesets/cli/changelog",
    "commit": false,
    "fixed": [],
    "linked": [],
    "access": "public",
    "baseBranch": "main",
    "updateInternalDependencies": "patch",
    "ignore": []
}
```

- `changelog: "@changesets/cli/changelog"` — enables changelog generation, `changeset version` auto-generates CHANGELOG entries
- `access: "public"` — scoped packages published publicly
- `ignore` — all packages participate in version management, including `cmtx-vscode`

### 5.2. Release Scripts

```json
{
    "postchangeset:version": "node scripts/release-changelog.mjs",
    "release:version": "pnpm changeset version",
    "release:publish": "pnpm changeset publish && git push --follow-tags",
    "release:all": "pnpm changeset version && pnpm prepublish:validate && pnpm changeset publish && git push --follow-tags"
}
```

For single-step operations, directly use `pnpm changeset <command>`, no longer through wrapper scripts.

### 5.3. Packages Participating in Version Management

All packages participate:

- `@cmtx/ai`
- `@cmtx/asset`
- `@cmtx/core`
- `@cmtx/fpe-wasm`
- `@cmtx/markdown-it-presigned-url`
- `@cmtx/markdown-it-presigned-url-adapter-nodejs`
- `@cmtx/rule-engine`
- `@cmtx/storage`
- `@cmtx/template`
- `@cmtx/autocorrect-wasm` (new package, not yet published)
- `cmtx-vscode`

## 6. Quick Command Reference

### 6.1. Git Query Commands

```bash
# Find the package's previous version tag
git tag --list '@cmtx/core/*' --sort=-v:refname | head -1

# View changes since last version (filtered by package)
git diff <last-tag>...HEAD -- packages/core/

# View all commits (filtered by package)
git log <last-tag>...HEAD -- packages/core/

# View changed file list
git diff <last-tag>...HEAD --name-only -- packages/core/
```

### 6.2. npm Scripts Reference

| Script | Command | Trigger | Description |
|--------|---------|---------|-------------|
| `postchangeset:version` | `node scripts/release-changelog.mjs` | Auto | Adds date to version titles |
| `release:version` | `pnpm changeset version` | Release | Version calculation + CHANGELOG generation |
| `release:publish` | `pnpm changeset publish && git push --follow-tags` | Release | Publish to npm and push tags |
| `release:all` | `pnpm changeset version && pnpm prepublish:validate && pnpm changeset publish && git push --follow-tags` | Release | Complete release workflow |
| `prepublish:validate` | `validate:build` + `validate:tests` + `validate:typecheck` | Pre-publish | Three-part pre-publish validation |

### 6.3. Common Operations Quick Reference

```bash
# Daily: create changeset (manual, recommended)
# Directly create CHANGESET-XXX-<description>.md in .changeset/

# View pending release status
pnpm changeset status --verbose

# Release: version calculation + CHANGELOG version title date addition
pnpm changeset version

# Release: validate
pnpm prepublish:validate

# Release: commit
git add -A && git commit -m "Release v<version>"

# Release: push to npm
pnpm changeset publish && git push --follow-tags

# Debug: run changelog replacement separately
node scripts/release-changelog.mjs

# Preview release (dry-run)
pnpm changeset version --dry-run
pnpm changeset publish --dry-run
```

## 7. Reference Documents

- [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) — CHANGELOG format standard
- [Semantic Versioning](https://semver.org/spec/v2.0.0.html) — SemVer specification
- [Changesets official docs](https://github.com/changesets/changesets) — version management tool
- [Package Publishing Guide](./DEV-006-publish_guide.md) — complete publishing workflow
