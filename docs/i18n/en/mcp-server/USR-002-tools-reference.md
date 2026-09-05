---
title: "Tools Reference"
category: guide
sidebar_group: "AI Agent（MCP）"
lang: en
---

# Tools Reference

> This document is intended for the end users of the MCP Server: AI Agents. Provide this document to the Agent or let it read it directly.

## 1. scan.analyze

Scan local images in a directory and analyze their references in Markdown files.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| projectRoot | string | Yes | Project root directory (path safety restricted) |
| searchDir | string | Yes | Scan directory |

**Returns:** List of images (with reference counts), skipped files, total statistics.

## 2. upload.preview

Preview the upload operation result (dry run), without actually modifying files.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| projectRoot | string | Yes | Project root directory |
| searchDir | string | Yes | Scan directory |
| provider | string | No | Cloud storage provider (aliyun-oss \| tencent-cos) |
| region | string | No | Storage region |
| bucket | string | No | Bucket name |
| accessKeyId | string | No | Access Key ID |
| accessKeySecret | string | No | Access Key Secret |
| secretId | string | No | Secret ID (Tencent Cloud) |
| secretKey | string | No | Secret Key (Tencent Cloud) |

## 3. upload.run

Execute the actual upload and reference replacement.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| projectRoot | string | Yes | Project root directory |
| searchDir | string | Yes | Scan directory |
| provider | string | No | Cloud storage provider |
| region | string | No | OSS region |
| bucket | string | No | OSS bucket name |
| accessKeyId | string | No | Access Key ID |
| accessKeySecret | string | No | Access Key Secret |
| secretId | string | No | Secret ID (Tencent Cloud) |
| secretKey | string | No | Secret Key (Tencent Cloud) |
| uploadPrefix | string | No | Upload path prefix |
| namingTemplate | string | No | Naming template (e.g. `{date}_{md5_8}{ext}`) |

## 4. find.filesReferencingImage

Find all Markdown files that reference a specified image.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| imagePath | string | Yes | Image path |
| searchDir | string | Yes | Search directory |

## 5. find.referenceDetails

Get detailed location information (line number, column, original text) for image references.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| imagePath | string | Yes | Image path |
| searchDir | string | Yes | Search directory |

## 6. delete.image

Delete an image (with reference checking support).

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| imagePath | string | Yes | Image path |
| searchDir | string | No | Search directory (defaults to current working directory) |
| force | boolean | No | Force delete (skip reference checking) |

## 7. cleanup.images

Clean up images not referenced by any Markdown file in a directory.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| searchDir | string | No | Search directory (defaults to current working directory) |
| strategy | string | No | Delete strategy (trash \| move \| hard-delete, defaults to trash) |

## 8. transfer.analyze

Analyze the transfer requirements for remote images.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | Markdown file path |
| sourceDomain | string | No | Source storage domain |

## 9. transfer.preview

Preview the transfer operation result (dry run).

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | Markdown file path |
| sourceDomain | string | No | Source storage domain |
| targetDomain | string | No | Target storage domain |
| prefix | string | No | Target path prefix |

## 10. transfer.execute

Execute remote image transfer.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | Markdown file path |
| provider | string | No | Cloud storage provider |
| sourceAccessKeyId | string | No | Source Access Key ID |
| sourceAccessKeySecret | string | No | Source Access Key Secret |
| sourceRegion | string | No | Source storage region |
| sourceBucket | string | No | Source bucket |
| targetAccessKeyId | string | No | Target Access Key ID |
| targetAccessKeySecret | string | No | Target Access Key Secret |
| targetRegion | string | No | Target storage region |
| targetBucket | string | No | Target bucket |
| sourceDomain | string | No | Source storage domain |
| targetDomain | string | No | Target storage domain |
| prefix | string | No | Target path prefix |
| overwrite | boolean | No | Whether to overwrite existing files |
| concurrency | number | No | Concurrency level (default 5) |

## 11. scan.fileRefs

Scan file references in all Markdown files in a directory.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| searchDir | string | No | Search directory (defaults to current directory) |

**Returns:** `{ files: Array<{ file: string; refs: number }>; total: number }`

## 12. file.upload

Upload local file references in a Markdown file to cloud storage.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | Markdown file path |

**Returns:** `{ succeeded: number; failed: number }`

## 13. file.download

Download remote file references in a Markdown file to local storage.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | Markdown file path |
| outputDir | string | No | Output directory (defaults to `./downloads`) |

**Returns:** `{ succeeded: number; failed: number; skipped: number }`

## 14. file.delete

Delete a file and check references (safe deletion).

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| filePath | string | Yes | File path to delete |

**Returns:** `{ deleted: number; referencesRemoved: number }`
