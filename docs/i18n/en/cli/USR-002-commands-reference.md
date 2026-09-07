---
title: "Commands Reference"
category: guide
sidebar_group: "命令行工具"
lang: en
---

# Commands Reference

## 1. analyze - Resource Analysis Command Group

Entry point for resource analysis commands.

```bash
cmtx analyze <command>
```

Subcommands:

| Subcommand | Description |
|------------|-------------|
| `images` | Scan and analyze images in a directory |
| `links` | Check link accessibility in files or stdin |
| `check-url` | Check accessibility of a single URL |

### 1.1. analyze images - Scan and Analyze

Scan Markdown files in a directory, extract image references, and aggregate by image.

Output is **aggregated by image**: each image shows its total reference count, list of referencing files, and local file size.
Multiple references to the same image in the same file are recorded separately, not deduplicated by file.

```bash
cmtx analyze images <searchDir> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--depth` | `-d` | number | Recursion depth (all \| 0-N) |
| `--extensions` | `-e` | string | Allowed extensions, comma-separated |
| `--maxSize` | `-m` | number | Maximum file size (bytes) |
| `--output` | `-o` | string | Output format: json \| table \| plain |

Output example (table format):

```
Analyze Result

  Image                            Size      Refs  Files
  ------------------------------ ---------- ------ ------
  assets/photo.png                100.0 KB      3      2
  images/diagram.jpg              140.0 KB      2      1

Summary: 2 images, 0 skipped, 240.0 KB total, 5 references, 3 md files

Reference Details:
  assets/photo.png
    docs/intro.md  (1)
    docs/guide.md  (2)
  images/diagram.jpg
    docs/guide.md  (2)
```

Output format notes:

- `Refs`: Total number of references to this image across all md files (0 = orphan image)
- `Files`: Number of md files that reference this image (deduplicated)
- `Status`: `[orphan]` marker indicates the image is not referenced by any md file
- In Reference Details, `[orphan]` marker indicates an orphan image with no reference details
- `fileSize` is only valid for local images; displays `-` when no local file exists
- `--extensions` controls the image file types to scan, defaults to `png,jpg,jpeg,gif,svg,webp`
- `--maxSize` filters images exceeding the specified size (applies to both referenced and orphan images)

### 1.2. analyze links - Check Link Accessibility

Check accessibility of links (remote URLs and local paths) in Markdown files, directories, or stdin.

Supports three input modes:
- **File mode**: specify a file path, read its content, and check links within
- **Directory mode**: specify a directory path, recursively scan `.md` files, and aggregate results
- **Stdin mode**: use `--stdin` to read content from standard input

```bash
cmtx analyze links [filePath] [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `--stdin` | | boolean | | Read content from standard input |
| `--output` | `-o` | string | `table` | Output format: json \| table \| plain |
| `--concurrency` | `-c` | number | `5` | Concurrency for checks |
| `--timeout` | `-t` | number | `5000` | Request timeout (ms) |
| `--skip-local` | | boolean | `false` | Skip local file path checking |
| `--skip-http` | | boolean | `false` | Skip HTTP URL reachability checking |
| `--skip-code-blocks` | | boolean | `false` | Skip links in fenced/indented/inline code |
| `--resolve-anchors` | | boolean | `false` | Resolve heading anchors (fully reuses github-slugger rules) |
| `--project-root` | | string | `process.cwd()` | Fallback project root when local paths fail to resolve relative to current file |
| `--depth` | `-d` | number | `Infinity` | Directory scan recursion depth |
| `--glob` | | string | `**/*.md` | File matching pattern for directory scan |
| `--filter-domain` | | string | | Only check URLs for the specified domain |
| `--strict` | | boolean | `false` | Strict mode: exit code 1 if inaccessible links exist |

> **Note**: `--include-local` is deprecated. As of this version, local links are checked by default; to restore the old behavior (checking only remote links), use `--skip-local`.

Output example (table format, directory scan):

```
docs/i18n/en/mcp-server/README.md
  [local] ../../docs/CFG-001.md -> MISSING

docs/i18n/en/asset/README.md
  [local] ../../docs/CFG-001.md -> MISSING

Summary: 64 files scanned, 156 links checked, 2 broken links found
```

Usage examples:

```bash
# Check links in a file (checks both remote and local by default)
cmtx analyze links ./docs/article.md

# Check only remote links
cmtx analyze links ./docs/article.md --skip-local

# Skip network requests, only check local dead links
cmtx analyze links ./docs/article.md --skip-http

# Scan directory (skip example links in code blocks, resolve heading anchors)
cmtx analyze links ./docs/i18n/en --skip-http --skip-code-blocks --resolve-anchors

# Specify project root for resolving out-of-bounds relative paths when scanning subdirectories
cmtx analyze links ./docs/i18n/en/cli --skip-http --project-root .

# Check only the current directory .md files
cmtx analyze links ./docs --depth 0

# Check only links for a specific domain
cmtx analyze links ./docs/article.md --filter-domain example.com

# Read content from stdin
cat ./docs/article.md | cmtx analyze links --stdin

# CI scenario: return exit code 1 when dead links exist
cmtx analyze links ./docs/article.md --strict
```

### 1.3. analyze check-url - Check a Single URL

Check accessibility of a single URL, independent of file content.

```bash
cmtx analyze check-url <url> [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `--output` | `-o` | string | `table` | Output format: json \| table \| plain |
| `--timeout` | `-t` | number | `5000` | Request timeout (ms) |
| `--strict` | | boolean | `false` | Strict mode: exit code 1 if URL is inaccessible |

Usage examples:

```bash
# Check a single URL
cmtx analyze check-url https://example.com/image.png

# CI scenario: return exit code 1 when URL is inaccessible
cmtx analyze check-url https://example.com/missing.png --strict

# JSON format output
cmtx analyze check-url https://example.com/image.png --output json
```

## 2. image download - Download Remote Images

Extract remote images from Markdown files and download them locally.

```bash
cmtx image download <input> --output-dir <dir> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--output-dir` | `-o` | string | Output directory (required) |
| `--domain` | `-d` | string | Only download images from the specified domain |
| `--naming-template` | `-n` | string | File naming template |
| `--concurrency` | `-c` | number | Concurrency level |
| `--overwrite` | | boolean | Overwrite existing files |
| `--dry-run` | | boolean | Preview mode |
| `--verbose` | `-v` | boolean | Verbose output |

## 3. image upload - Upload Images

Upload local images to object storage. Three mutually exclusive modes are supported:

- **Markdown mode** (default): Upload images referenced in a Markdown file and replace references
- **File mode** (`--files`): Upload image files directly by path
- **Clipboard mode** (`--from-clipboard`): Read an image from the system clipboard and upload

```bash
cmtx image upload [filePath] [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--files` | | string[] | Image file paths to upload directly, supports multiple |
| `--from-clipboard` | | boolean | Upload image from system clipboard |
| `--target` | | string | Storage pool name (corresponds to storages in cmtx.config.yaml) |
| `--config` | `-c` | string | Configuration file path |
| `--provider` | `-p` | string | Cloud storage provider (aliyun-oss \| tencent-cos) |
| `--region` | | string | Storage region, e.g. oss-cn-hangzhou |
| `--bucket` | | string | Bucket name |
| `--prefix` | | string | Remote path prefix |
| `--conflict-strategy` | | string | Conflict strategy (skip \| overwrite) |
| `--verbose` | `-v` | boolean | Verbose output |

After a successful upload, the last image URL is automatically copied to the system clipboard.

**Examples**:

```bash
# Markdown mode (traditional)
cmtx image upload article.md

# File mode: upload a single image
cmtx image upload --files screenshot.png

# File mode: upload multiple images
cmtx image upload --files image1.png image2.jpg

# Clipboard mode
cmtx image upload --from-clipboard

# Specify storage pool
cmtx image upload --files logo.png --target blog
```

## 4. image compress - Compress Images

Compress image files (JPEG/PNG/WebP/AVIF), supporting single file or batch directory compression. Requires `sharp` (`pnpm add sharp`).

```bash
cmtx image compress <path> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--quality` | `-q` | number | Compression quality 1-100 (default reads config or 80) |
| `--format` | `-f` | string | Target format (original \| jpeg \| png \| webp \| avif) |
| `--output` | `-o` | string | Output directory (overwrites original if not specified) |
| `--config` | `-c` | string | Configuration file path |
| `--verbose` | `-v` | boolean | Verbose output |

**Examples**:

```bash
# Compress a single image
cmtx image compress photo.jpg

# Compress all images in a directory, output to a new directory
cmtx image compress ./images/ --output ./compressed/

# Specify quality and format
cmtx image compress ./images/ --quality 60 --format webp
```

## 5. image resize - Resize Images

Resize images in Markdown files, supporting OSS/COS server-side resizing and client-side img attribute resizing.

```bash
cmtx image resize <filePath> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--width` | `-w` | string | Target width (pixels or percentage, e.g. 400 or 60%) |
| `--height` | | string | Target height (pixels or auto) |
| `--widths` | | string | List of available widths (comma-separated, e.g. 360,480,640,800) |
| `--direction` | `-d` | string | Resize direction (in: enlarge, out: shrink) |
| `--domains` | | string | Server-side resize domain configuration JSON |
| `--config` | `-c` | string | Configuration file path |
| `--verbose` | `-v` | boolean | Verbose output |

**Examples**:

```bash
# Set image width to 800px
cmtx image resize article.md --width 800

# Use width list + direction selection
cmtx image resize article.md --widths 360,480,640,800 --direction out
```

## 6. image delete - Delete Images

Safely delete specified images (with reference checking and batch support).

```bash
cmtx image delete <imagePath..> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--strategy` | `-s` | string | Delete strategy (trash \| move \| hard-delete) |
| `--force` | `-f` | boolean | Force delete (skip reference checking) |
| `--remove-references` | `-r` | boolean | Remove image markers from referencing Markdown files |
| `--move-dir` | | string | Target directory for move strategy |
| `--dry-run` | | boolean | Preview mode |
| `--yes` | `-y` | boolean | Auto-confirm |

## 7. format - Markdown and HTML Conversion

Convert between Markdown image syntax and HTML image syntax.

```bash
cmtx format <filePath> --to <markdown|html> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--to` | `-t` | string | Target format: markdown \| html (required) |
| `--output` | `-o` | string | Output file path |
| `--width` | | string | Set HTML img width |
| `--height` | | string | Set HTML img height |
| `--in-place` | `-i` | boolean | Modify the original file directly |
| `--dry-run` | `-d` | boolean | Preview mode |
| `--verbose` | `-v` | boolean | Verbose output |

## 8. image copy - Copy Remote Images

Copy remote images from one object storage to another and update Markdown references.

```bash
cmtx image copy <filePath> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--config` | `-c` | string | Configuration file path |
| `--dry-run` | `-d` | boolean | Preview mode |
| `--concurrency` | `-n` | number | Concurrency level |
| `--verbose` | `-v` | boolean | Verbose output |
| `--provider` | | string | Target cloud storage provider |
| `--source-access-key-id` | | string | Source accessKeyId |
| `--source-access-key-secret` | | string | Source accessKeySecret |
| `--source-region` | | string | Source storage region |
| `--source-bucket` | | string | Source bucket |
| `--target-access-key-id` | | string | Target accessKeyId |
| `--target-access-key-secret` | | string | Target accessKeySecret |
| `--target-region` | | string | Target storage region |
| `--target-bucket` | | string | Target bucket |
| `--target-domain` | | string | Target custom domain |
| `--prefix` | `-p` | string | Target path prefix |
| `--naming-template` | `-t` | string | Naming template |
| `--overwrite` | | boolean | Overwrite existing files |
| `--temp-dir` | | string | Temporary directory |
| `--format` | `-f` | string | Output format: json \| table \| plain |

> Without `--config`, the default `cmtx.config.yaml` or `.cmtx/config.yaml` is discovered by walking up the directory tree; `--provider` only takes effect in the no-config-file fallback, while the file's `adapter` wins when a config file is present.

## 9. image move - Move Remote Images

Move remote images in Markdown files to a target storage (source file deleted).

```bash
cmtx image move <filePath> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--config` | `-c` | string | Configuration file path |
| `--provider` | | string | Cloud storage provider (aliyun-oss \| tencent-cos) |
| `--source-access-key-id` | | string | Source storage access key ID |
| `--source-access-key-secret` | | string | Source storage access key secret |
| `--source-region` | | string | Source storage region |
| `--source-bucket` | | string | Source bucket |
| `--target-access-key-id` | | string | Target storage access key ID |
| `--target-access-key-secret` | | string | Target storage access key secret |
| `--target-region` | | string | Target storage region |
| `--target-bucket` | | string | Target bucket |
| `--target-domain` | | string | Target custom domain |
| `--prefix` | `-p` | string | Target path prefix |
| `--naming-template` | `-t` | string | Naming template |
| `--concurrency` | `-n` | number | Concurrency level |
| `--overwrite` | | boolean | Overwrite existing files |
| `--temp-dir` | | string | Temporary directory path |
| `--dry-run` | `-d` | boolean | Preview mode |
| `--verbose` | `-v` | boolean | Verbose output |
| `--quiet` | `-q` | boolean | Quiet mode |
| `--format` | `-f` | string | Output format (json \| table \| plain) |

> Without `--config`, the default `cmtx.config.yaml` or `.cmtx/config.yaml` is discovered by walking up the directory tree; `--provider` only takes effect in the no-config-file fallback, while the file's `adapter` wins when a config file is present.

## 10. image cleanup - Clean Up Unreferenced Images

Clean up all images not referenced by any Markdown file in a directory. First scans the directory to identify orphan images, then deletes them one by one.

```bash
cmtx image cleanup [searchDir] [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `<searchDir>` | | string | | Image directory to clean |
| `--strategy` | `-s` | string | `trash` | Delete strategy: trash \| move \| hard-delete |
| `--dry-run` | | boolean | `false` | Preview mode, does not actually delete |
| `--force` | `-f` | boolean | `false` | Force delete (skip confirmation) |
| `--yes` | `-y` | boolean | `false` | Auto-confirm |
| `--move-dir` | | string | | Target directory for move strategy |
| `--extensions` | `-e` | string | | Image extension filter, comma-separated |
| `--max-size` | `-m` | number | | Maximum file size (bytes), skip if exceeded |
| `--output` | `-o` | string | `table` | Output format: json \| table \| plain |

## 11. image presign - Generate Presigned URLs

Generate presigned URLs for images in cloud storage.

```bash
cmtx image presign [input] [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--url` | `-u` | string | Single image URL |
| `--expires` | `-e` | number | Expiration time (seconds) |
| `--provider` | `-p` | string | Cloud storage provider |
| `--config` | `-c` | string | Configuration file path |
| `--verbose` | `-v` | boolean | Verbose output |

## 12. section-numbers add - Add Section Numbers

Automatically add hierarchical numbers to Markdown headings (e.g. `## 1. Title`). Supports loading `add-section-numbers` rule configuration from config file; CLI arguments can override config values.

```bash
cmtx section-numbers add <filePath> [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `--config` | `-c` | string | | Configuration file path |
| `--min-level` | | number | 2 | Minimum heading level |
| `--max-level` | | number | 6 | Maximum heading level |
| `--start-level` | | number | 2 | Starting level |
| `--separator` | | string | `.` | Number separator |
| `--output` | `-o` | string | | Output file path (default overwrites original) |
| `--in-place` | `-i` | boolean | `false` | Modify file in place |
| `--dry-run` | `-d` | boolean | `false` | Preview mode |
| `--verbose` | `-v` | boolean | `false` | Verbose output |

Config load priority: CLI arguments > config file > defaults. When `--config` is not specified, automatically traverses parent directories to find `cmtx.config.yaml` or `.cmtx/config.yaml`.

Examples:

```bash
# Add numbers to h2-h6, modify in place
cmtx section-numbers add ./docs/article.md --in-place

# Add numbers to h2-h3 only, use custom separator
cmtx section-numbers add ./docs/article.md --min-level 2 --max-level 3 --separator "-" --in-place

# Use config file
cmtx section-numbers add ./docs/article.md --config ./cmtx.config.yaml --in-place

# Preview result
cmtx section-numbers add ./docs/article.md --dry-run
```

## 13. section-numbers remove - Remove Section Numbers

Remove section numbers from Markdown headings. Supports loading `remove-section-numbers` rule configuration from config file; CLI arguments can override config values.

```bash
cmtx section-numbers remove <filePath> [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `--config` | `-c` | string | | Configuration file path |
| `--min-level` | | number | 1 | Minimum heading level |
| `--max-level` | | number | 6 | Maximum heading level |
| `--output` | `-o` | string | | Output file path (default overwrites original) |
| `--in-place` | `-i` | boolean | `false` | Modify file in place |
| `--dry-run` | `-d` | boolean | `false` | Preview mode |
| `--verbose` | `-v` | boolean | `false` | Verbose output |

Config load priority: CLI arguments > config file > defaults. When `--config` is not specified, automatically traverses parent directories to find `cmtx.config.yaml` or `.cmtx/config.yaml`.

Examples:

```bash
# Remove numbers from all headings
cmtx section-numbers remove ./docs/article.md --in-place

# Use config file
cmtx section-numbers remove ./docs/article.md --config ./cmtx.config.yaml --in-place

# Output to a new file
cmtx section-numbers remove ./docs/article.md --output ./docs/clean.md
```

## 14. publish - Execute Preset to Process Documents

Process documents according to preset configuration, supporting scenarios such as publishing (prototype creation) and platform adaptation (wechat/zhihu presets).

```bash
cmtx publish <input> --preset wechat --to-dir ./output
```

### 12.1. publish Preset (Document Publishing)

Create directories, adapt front matter, copy assets, update references:

```bash
cmtx publish <input> --to-dir <dir> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `<input>` | | string | File/directory/glob path |
| `--to-dir` | `-t` | string | Target directory |
| `--preset` | | string | Preset name (default: publish) |
| `--dry-run` | `-d` | boolean | Preview without writing |
| `--verbose` | `-v` | boolean | Verbose output |
| `--force` | | boolean | Overwrite existing |

## 15. config - Configuration Management

View and manage CLI configuration.

```bash
cmtx config <action> [options]
```

| Subcommand | Description |
|------------|-------------|
| `init` | Create default configuration file |
| `show` | Display default configuration template |

### 15.1. config init

Create default configuration file.

```bash
cmtx config init [options]
```

| Option | Alias | Type | Default | Description |
|--------|-------|------|---------|-------------|
| `--output-file` | `-o` | string | `cmtx.config.yaml` | Output filename |
| `--force` | `-f` | boolean | `false` | Force overwrite existing file |

### 15.2. config show

Display default configuration template.

```bash
cmtx config show
```

## 16. pack - Pack a Self-Contained Markdown Zip

Pack a Markdown file with its local assets into a self-contained `article.zip`
(`index.md` + `.manifest.yaml` + `assets/`).

```bash
cmtx pack <input> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--output` | `-o` | string | Output zip path |
| `--strip-frontmatter` | | boolean | Remove frontmatter (kept by default) |

```bash
cmtx pack ./article.md --output ./article.zip
```

## 17. unpack - Unpack a Zip to a Directory

```bash
cmtx unpack <input> [options]
```

| Option | Type | Description |
|--------|------|-------------|
| `--output-dir` | string | Target directory |
| `--overwrite` | boolean | Overwrite existing files |

```bash
cmtx unpack ./article.zip --output-dir ./restored/
```

## 18. bundle - Bundle Pack & Upload (OSS-Neutral Target)

```bash
cmtx bundle pack <input> [options]
cmtx bundle upload <input> [options]
```

`bundle pack` takes the same parameters as top-level `pack`.
`bundle upload` uploads the zip to OSS (default bucket `cc01cc-ew`) and prints a
locator key to paste into the EW Admin "Import Bundle" page:

| Option | Type | Description |
|--------|------|-------------|
| `--key` | string | Custom OSS key (auto-generated `bundles/...` by default) |
| `--region` | string | OSS region (default `oss-cn-hangzhou`) |
| `--bucket` | string | OSS bucket (default `cc01cc-ew`) |
| `--endpoint` | string | OSS intranet endpoint (optional) |

Credentials come from `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET`
(or the `ALIYUN_*` equivalents).

```bash
cmtx bundle pack ./article.md --output ./article.zip
cmtx bundle upload ./article.zip
```

## 19. file upload - Upload Arbitrary Files

```bash
cmtx file upload <filePath> [options]
```

| Option | Alias | Type | Description |
|--------|-------|------|-------------|
| `--config` | `-c` | string | Config file path |
| `--provider` | | string | Cloud storage provider |
| `--region` | | string | Storage region |
| `--bucket` | | string | Storage bucket |
| `--prefix` | | string | Remote path prefix |
| `--verbose` | | boolean | Verbose output |

```bash
cmtx file upload ./backup.tar.gz --prefix archives/
```
