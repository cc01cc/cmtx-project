---
title: "@cmtx/asset - Service Layer"
category: api
sidebar_order: 21
sidebar_group: "@cmtx/asset"
lang: en
package: "@cmtx/asset"
module: services
status: stable
---

# @cmtx/asset - Service Layer

> Core service layer for Markdown image asset management, providing orchestration for upload, download, cross-storage transfer, and deletion.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/asset
```

## 2. Quick Start

```typescript
import {
  UploadService,
  DownloadService,
  TransferService,
  DeleteService,
} from '@cmtx/asset'

// UploadService — single storage upload
const uploader = new UploadService({
  adapter: ossAdapter,
  namingTemplate: '{date}/{name}{ext}',
})
const result = await uploader.uploadImagesInDocument(markdown, '/path/to/article.md')

// DownloadService — multi-storage download
const downloader = createDownloadService({
  sourceAdapters: [{ domain: 'cdn.example.com', adapter: ossAdapter }],
  namingTemplate: '{date}/{originalName}{ext}',
})
const downloadResult = await downloader.downloadImages(markdown, './images/')

// TransferService — cross-storage transfer
const transfer = createTransferService({
  sourceAdapters: [{ domain: 'old-cdn.example.com', adapter: ossAdapter }],
  targetAdapter: cosAdapter,
  namingTemplate: '{name}_{md5_8}{ext}',
})
const transferResult = await transfer.transferImages(markdown, '/path/to/article.md')

// DeleteService — image deletion
const deleter = new DeleteService({ baseDirectory: '/path/to/workspace' })
const target = await deleter.scanReferences('./images/photo.png')
const deleteResult = await deleter.delete(target)
```

## 3. Core Service

### 3.1. Service

Service base interface, all services must implement this interface.

```ts
interface Service<TConfig = unknown> {
  readonly id: string
  initialize?(config: TConfig): void | Promise<void>
  dispose?(): void | Promise<void>
}
```

| Property | Type | Description |
|:------|:------|:------|
| `id` | `string` | Service unique identifier |
| `initialize?` | `(config: TConfig) => void \| Promise<void>` | Initialization (optional) |
| `dispose?` | `() => void \| Promise<void>` | Disposal (optional) |

### 3.2. FileService

Unified file-system entry (read file → core plain-text processing → write back), created by `createFileService`.

```ts
function createFileService(config?: FileServiceConfig & { accessor?: FileAccessor }): FileService
```

| Method | Signature | Description |
|:------|:------|:------|
| `filterImagesFromFile` | `(fileAbsPath: string) => Promise<...>` | Read a file and filter images |
| `filterRefsFromFile` | `(fileAbsPath: string) => Promise<...>` | Read a file and filter all file references |
| `filterImagesFromDirectory` | `(dirAbsPath: string) => Promise<...>` | Batch-filter a directory |
| `replaceImagesInFile` | `(fileAbsPath: string, replaceOptions: ReplaceOptions[]) => Promise<FileReplaceResult>` | Replace image references in a file and write back |
| `replaceImagesInDirectory` | `(dirAbsPath: string, replaceOptions: ReplaceOptions[], scanOptions?) => Promise<...>` | Batch-replace a directory |
| `scanDirectory` | `(dirAbsPath: string, options?: DirectoryScanOptions) => Promise<string[]>` | Scan a directory, return Markdown file paths |
| `deleteLocalImage` | `(filePath: string, options: DeleteFileOptions) => Promise<DeleteFileResult>` | Delete a local image (trash/move/hard-delete) |
| `deleteLocalImageSafely` | `(imgAbsPath: string, rootAbsPath: string, options: DeleteFileOptions) => Promise<...>` | Reference-check before deleting |

`FileAccessor` / `FsFileAccessor` is the file I/O abstraction (default local-filesystem implementation, injectable).

| Class | Description |
|:------|:------|
| `FileAccessor` | File I/O abstraction interface |
| `FsFileAccessor` | Default local-filesystem implementation |

```ts
function createFileService(config?: FileServiceConfig & { accessor?: FileAccessor }): FileService
```

## 4. Upload Service

### 4.1. UploadService

Upload local images from a Markdown document to a single object storage target.

```ts
class UploadService implements Service<UploadServiceConfig> {
  readonly id = 'upload'
  constructor(config: UploadServiceConfig)
  initialize(config?: UploadServiceConfig): void
  uploadImagesInDocument(document: string, basePath: string, options?: UploadInvocationOptions): Promise<UploadResult>
  uploadRefsInDocument(document: string, basePath: string, options?: UploadInvocationOptions): Promise<UploadResult>
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `uploadImagesInDocument(document, basePath, options?)` | `Promise<UploadResult>` | Upload local images in document |
| `uploadRefsInDocument(document, basePath, options?)` | `Promise<UploadResult>` | Upload local file references in document (generalized, not limited to images) |

#### UploadServiceConfig

| Property | Type | Description |
|:------|:------|:------|
| `adapter` | `StorageAdapter` | Target storage adapter for upload (required) |
| `prefix?` | `string` | Upload prefix path |
| `namingTemplate?` | `string` | Naming template |
| `conflictStrategy?` | `ConflictResolutionStrategy` | Conflict resolution strategy |
| `replace?` | `ReplaceConfig` | Image replacement configuration |
| `logger?` | `Logger` | Logger callback |
| `domain?` | `string` | Custom domain (URLs are replaced with this domain after upload) |

#### UploadResult

| Property | Type | Description |
|:------|:------|:------|
| `content` | `string` | Processed Markdown content |
| `succeeded` | `number` | Number of successfully uploaded images |
| `failed` | `FailedItemDetail[]` | Details of failed images |
| `skipped` | `FailedItemDetail[]` | Details of skipped images |
| `downloaded` | `FailedItemDetail[]` | Details of downloaded images |

#### UploadInvocationOptions

Optional override parameters at call time (dynamically override service configuration).

| Property | Type | Description |
|:------|:------|:------|
| `prefix?` | `string` | Upload prefix |
| `namingTemplate?` | `string` | Naming template |
| `conflictStrategy?` | `ConflictResolutionStrategy` | Conflict resolution strategy |
| `replace?` | `ReplaceConfig` | Image replacement configuration |
| `domain?` | `string` | Custom domain (URLs are replaced with this domain after upload) |

#### createUploadService

```ts
function createUploadService(config: UploadServiceConfig): UploadService
```

#### Example

```typescript
import { createUploadService } from '@cmtx/asset'
import { createAliyunOssAdapter } from '@cmtx/storage'

const service = createUploadService({
  adapter: createAliyunOssAdapter({ bucket: 'my-bucket', region: 'oss-cn-hangzhou' }),
  namingTemplate: '{date}/{md5_8}{ext}',
  conflictStrategy: { type: 'skip-all' },
  replace: {
    fields: { src: '{cloudSrc}', alt: '{originalAlt}' },
  },
})

const result = await service.uploadImagesInDocument(markdown, '/path/to/article.md')
console.log(`Uploaded ${result.uploaded} images`)
```

#### Low-Level Batch Functions (`@cmtx/asset/upload` subpath)

```ts
function batchUploadImages(sources: UploadSource[], config: BatchUploadConfig): Promise<BatchUploadResult>
function matchesToSources(matches: FileRef[], baseDir: string): UploadSource[]
function renderReplacementText(image: ImageMatch, cloudResult: { cloudUrl: string; variables: Record<string, string> }, replaceOptions?: { fields: Record<string, string>; context?: Record<string, string> }, imageFormat?: "markdown" | "html"): string
```

| Function | Description |
|:------|:------|
| `batchUploadImages` | Batch upload (per-batch content dedup), called internally by `UploadService` |
| `matchesToSources` | Convert image matches to upload sources |
| `renderReplacementText` | Render replaced reference text from field templates |

## 5. Download Service

### 5.1. DownloadService

Download remote images from a Markdown document to local, supporting multiple storage source adapters.

```ts
class DownloadService implements Service<DownloadServiceConfig> {
  readonly id = 'download'
  constructor(config: DownloadServiceConfig)
  initialize(config?: DownloadServiceConfig): void
  downloadImages(document: string, outputDir: string, options?: DownloadInvocationOptions): Promise<SimpleDownloadResult>
  downloadRefs(document: string, outputDir: string, options?: DownloadInvocationOptions): Promise<SimpleDownloadResult>
  downloadSingleUrl(url: string, localPath: string): Promise<number>
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `downloadImages(document, outputDir, options?)` | `Promise<SimpleDownloadResult>` | Download remote images in document |
| `downloadRefs(document, outputDir, options?)` | `Promise<SimpleDownloadResult>` | Download remote file references in document (generalized, not limited to images) |
| `downloadSingleUrl(url, localPath)` | `Promise<number>` | Download a single URL to local path (returns byte count) |

#### DownloadInvocationOptions

Optional override parameters at call time (dynamically override service configuration).

| Property | Type | Description |
|:------|:------|:------|
| `namingTemplate?` | `string` | Naming template |
| `concurrency?` | `number` | Download concurrency |
| `domain?` | `string` | Only download images from the specified domain |
| `overwrite?` | `boolean` | Whether to overwrite existing files |

#### DownloadServiceConfig

| Property | Type | Description |
|:------|:------|:------|
| `sourceAdapters?` | `StorageDomainConfig[]` | Multiple storage sources (domain -> adapter mapping) |
| `namingTemplate?` | `string` | Naming template |
| `concurrency?` | `number` | Download concurrency |
| `logger?` | `Logger` | Logger callback |

#### StorageDomainConfig

| Property | Type | Description |
|:------|:------|:------|
| `domain` | `string` | Custom domain (used for URL matching) |
| `adapter` | `StorageAdapter` | Corresponding storage adapter |

#### SimpleDownloadResult

| Property | Type | Description |
|:------|:------|:------|
| `succeeded` | `number` | Number of successes |
| `failed` | `number` | Number of failures |
| `skipped` | `number` | Number of skipped |

#### createDownloadService

```ts
function createDownloadService(config: DownloadServiceConfig): DownloadService
```

#### Example

```typescript
import { createDownloadService } from '@cmtx/asset'

const service = createDownloadService({
  sourceAdapters: [
    { domain: 'private.oss-cn-hangzhou.aliyuncs.com', adapter: ossAdapter },
  ],
  namingTemplate: '{date}/{name}_{md5_8}{ext}',
  concurrency: 3,
})

const result = await service.downloadImages(markdown, './downloads/')
console.log(`Downloaded ${result.success} images, ${result.failed} failed`)
```

## 6. Transfer Service

### 6.1. TransferService

Transfer remote images from a Markdown document between object storages (combines download + upload).

```ts
class TransferService implements Service<TransferServiceConfig> {
  readonly id = 'transfer'
  constructor(config: TransferServiceConfig)
  initialize(config?: TransferServiceConfig): void
  transferImages(document: string, filePath: string, options?: TransferInvocationOptions): Promise<TransferResult>
  transferRefs(document: string, filePath: string, options?: TransferInvocationOptions): Promise<TransferResult>
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `transferImages(document, filePath, options?)` | `Promise<TransferResult>` | Transfer remote images in document |
| `transferRefs(document, filePath, options?)` | `Promise<TransferResult>` | Transfer remote file references in document (generalized, not limited to images) |

#### TransferServiceConfig

| Property | Type | Description |
|:------|:------|:------|
| `sourceAdapters` | `StorageDomainConfig[]` | Source storage (multi-storage, domain -> adapter) |
| `targetAdapter` | `StorageAdapter` | Target storage adapter (single storage) |
| `targetPrefix?` | `string` | Target storage prefix |
| `targetDomain?` | `string` | Target storage custom domain |
| `sourceDomain?` | `string` | Source storage custom domain |
| `namingTemplate?` | `string` | Naming template |
| `concurrency?` | `number` | Concurrency |
| `deleteSource?` | `boolean` | Whether to delete source files |
| `logger?` | `Logger` | Logger callback |

#### TransferInvocationOptions

| Property | Type | Description |
|:------|:------|:------|
| `sourceDomain?` | `string` | Source storage custom domain |
| `targetDomain?` | `string` | Target storage custom domain |
| `targetPrefix?` | `string` | Target storage prefix |
| `namingTemplate?` | `string` | Naming template |
| `concurrency?` | `number` | Concurrency |
| `deleteSource?` | `boolean` | Whether to delete source files |

#### TransferResult

| Property | Type | Description |
|:------|:------|:------|
| `content` | `string` | Processed Markdown content |
| `succeeded` | `number` | Number of successfully transferred images |
| `failed` | `number` | Number of failures |
| `skipped` | `number` | Number of skipped |
| `mappings` | `UrlMapping[]` | Detailed URL mapping list |
| `errors` | `Array<{ url: string; error: string }>` | Error list |

#### createTransferService

```ts
function createTransferService(config: TransferServiceConfig): TransferService
```

#### Example

```typescript
import { createTransferService } from '@cmtx/asset'
import { createAliyunOssAdapter, createTencentCosAdapter } from '@cmtx/storage'

const service = createTransferService({
  sourceAdapters: [{ domain: 'old-cdn.example.com', adapter: createAliyunOssAdapter({...}) }],
  targetAdapter: createTencentCosAdapter({...}),
  targetDomain: 'new-cdn.example.com',
  namingTemplate: '{name}_{md5_8}{ext}',
  deleteSource: false,
})

const result = await service.transferImages(markdown, '/path/to/article.md')
console.log(`Transferred ${result.transferred} images`)
```

#### Low-Level Transfer Functions (`@cmtx/asset/transfer` subpath)

```ts
function createTransferManager(config: InternalTransferConfig): TransferManager
function transferRemoteImages(filePath: string, config: InternalTransferConfig): Promise<TransferResult>
```

| Function/Class | Description |
|:------|:------|
| `createTransferManager` | Create a transfer manager (internal config) |
| `transferRemoteImages` | Single-file transfer convenience (creates a manager internally) |
| `TransferConfigBuilder` | Chain-build `TransferConfig` (`.source()` / `.target()` / `.build()`) |

## 7. Delete Service

### 7.1. DeleteService

Provides image deletion functionality, including reference checking, file deletion (trash/move/permanent delete), and removing image references from Markdown files.

```ts
class DeleteService {
  constructor(config: DeleteServiceConfig)
  scanReferences(imagePath: string): Promise<DeleteTarget>
  delete(target: DeleteTarget): Promise<DeleteResult>
  safeDelete(imagePath: string, options?: SafeDeleteOptions): Promise<SafeDeleteResult>
  pruneDirectory(dirPath: string, options?: PruneOptions): Promise<PruneResult>
}
```

| Method | Return Value | Description |
|:------|:--------|:------|
| `scanReferences(imagePath)` | `Promise<DeleteTarget>` | Scan references to an image across all Markdown files |
| `delete(target)` | `Promise<DeleteResult>` | Execute deletion |
| `safeDelete(imagePath, options?)` | `Promise<SafeDeleteResult>` | Safe delete (combines scanReferences + delete) |
| `pruneDirectory(dirPath, options?)` | `Promise<PruneResult>` | Clean up all unreferenced images in a directory |

#### DeleteServiceConfig

| Property | Type | Description |
|:------|:------|:------|
| `baseDirectory` | `string` | Root directory absolute path (for searching Markdown files and resolving relative paths) |
| `options?` | `DeleteOptions` | Deletion options |
| `logger?` | `Logger` | Logger callback |

#### DeleteOptions

| Property | Type | Default | Description |
|:------|:------|:--------|:------|
| `strategy?` | `'trash' \| 'move' \| 'hard-delete'` | `'hard-delete'` | Deletion strategy |
| `trashDir?` | `string` | — | Trash directory (when strategy is `'move'`) |
| `maxRetries?` | `number` | `3` | Maximum retry count |
| `force?` | `boolean` | `false` | Whether to force deletion (ignoring reference check) |
| `removeFromMarkdown?` | `boolean` | `false` | Whether to remove image markers from all referencing files |
| `onProgress?` | `(progress: DeleteProgress) => void` | — | Progress callback |

#### DeleteResult

| Property | Type | Description |
|:------|:------|:------|
| `success` | `boolean` | Whether successful |
| `deletedCount` | `number` | Number of deleted files |
| `referencesRemovedFrom` | `number` | Number of files with references removed |
| `error?` | `string` | Error message |
| `details` | `DeleteDetail[]` | Detailed results |

#### DeleteProgress

| Property | Type | Description |
|:------|:------|:------|
| `currentFile?` | `string` | Currently processing file |
| `processedFiles` | `number` | Number of processed files |
| `totalFiles` | `number` | Total file count |
| `status` | `'scanning' \| 'deleting' \| 'removing-references' \| 'complete'` | Current status |

#### Example

```typescript
import { DeleteService } from '@cmtx/asset'

const service = new DeleteService({
  baseDirectory: '/path/to/workspace',
  options: { strategy: 'trash', removeFromMarkdown: true },
})

// Scan references
const target = await service.scanReferences('./images/photo.png')
console.log(`Referenced in ${target.referencedIn.length} files`)

// Execute deletion
const result = await service.delete(target)
console.log(`Deleted: ${result.deletedCount}, modified ${result.referencesRemovedFrom} markdown files`)

// Safe delete (reference check + delete in one step)
const safeResult = await service.safeDelete('./images/old.png', {
  strategy: 'move',
  trashDir: '/tmp/backup',
  removeFromMarkdown: true,
})

// Clean up orphan images
const pruneResult = await service.pruneDirectory('./images/', {
  extensions: ['png', 'jpg'],
  maxSize: 10 * 1024 * 1024,
})
console.log(`Pruned ${pruneResult.deletedCount} orphan images, freed ${pruneResult.freedSize} bytes`)
```

## 8. Image Compression (`@cmtx/asset/compress` subpath, requires `sharp`)

```ts
function compressBuffer(inputBuffer: Buffer, options?: CompressImageOptions, inputFormat?: string): Promise<Buffer>
function compressFile(filePath: string, options?: CompressImageOptions): Promise<CompressImageResult>
function compressImages(filePaths: string[], options?: CompressImageOptions): Promise<CompressImageResult[]>
```

| Function | Description |
|:------|:------|
| `compressBuffer` | Compress an in-memory image buffer (JPEG/PNG/WebP/AVIF) |
| `compressFile` | Compress a single image file (skips inapplicable files) |
| `compressImages` | Compress multiple image files |

## 9. IdGenerator

Multi-strategy ID generator, supporting slug, UUID, hash, and FF1 format-preserving encryption.

```ts
class IdGenerator {
  generate(strategy?: string, input?: string, options?): string
  generateUUID(): string
  generateHash(input: string, algorithm?: string, length?: number): string
  generateSlug(input: string, maxLength?: number): string
  encryptFF1(plaintext: string, encryptionKey: string | Buffer, options?: FF1EncryptOptions): string
  decryptFF1(ciphertext: string, encryptionKey: string | Buffer, options?): string
  validateEncryptedId(id: string, options): EncryptedIdValidationResult
}
```

#### Generation Strategies

| Strategy | Description |
|------|------|
| `slug` | Generate URL slug from text |
| `uuid` | Generate UUID v4 |
| `md5` | MD5 hash (defaults to first 8 characters) |
| `sha1` | SHA-1 hash (defaults to first 8 characters) |
| `sha256` | SHA-256 hash (defaults to first 8 characters) |
| `ff1` | FF1 format-preserving encryption |

#### Example

```typescript
import { IdGenerator } from '@cmtx/asset'

const gen = new IdGenerator()
gen.generate('slug', 'My Document Title')  // 'My-Document-Titl'
gen.generate('uuid')                        // '550e8400-...'
```

## 10. Pack & Validate (Bundle, `@cmtx/asset/pack` subpath)

### 11.1. pack / unpack

```typescript
import { pack, unpack } from "@cmtx/asset/pack";

const { zipPath, manifest } = await pack("./article.md", { outputPath: "./article.zip" });
await unpack("./article.zip", { outputDir: "./restored/" });
```

| Function | Description |
|:------|:------|
| `pack(input, options?)` | Pack a self-contained Markdown zip (`index.md` + `.manifest.yaml` + `assets/`) |
| `unpack(zipPath, options?)` | Unpack a zip to a directory |

### 11.2. generateManifest / serializeManifest / parseManifest

```typescript
import { generateManifest, serializeManifest, parseManifest } from "@cmtx/asset/pack";

const manifest = generateManifest("index.md", entries);
const yaml = serializeManifest(manifest);
const back = parseManifest(yaml);
```

| Function | Signature | Description |
|:------|:------|:------|
| `generateManifest` | `(main: string, entries: ManifestEntry[], opts?) => Manifest` | Build a manifest object |
| `serializeManifest` | `(manifest: Manifest) => string` | Serialize to YAML text |
| `parseManifest` | `(content: string) => Manifest` | Parse YAML text back to a manifest |
| `guessMime` | `(filePath: string) => string` | Guess MIME by extension (`application/octet-stream` when unknown) |
| `computeSha256` | `(filePath: string) => string` | File SHA-256 (`sha256:hex`) |
| `computeSha256FromString` | `(content: string \| Buffer) => string` | SHA-256 of a string/Buffer |
| `getFileSize` | `(filePath: string) => number` | File size in bytes |

### 11.3. validateBundle / inspectBundle

```typescript
import { validateBundle, inspectBundle } from "@cmtx/asset/pack";

const { manifest } = await inspectBundle(zipPath); // manifest only, no hash check
await validateBundle(zipPath, { maxTotalSize: 50 * 1024 * 1024, verifyHash: true });
```

| Function | Signature | Description |
|:------|:------|:------|
| `inspectBundle` | `(zipPath: string) => Promise<InspectResult>` | Manifest only, no hash check |
| `validateBundle` | `(zipPath: string, options?: ValidateOptions) => Promise<ValidateResult>` | Full validation (traversal/limits/hash/size) |

## 11. Link Accessibility Detection (Link Check)

> Added in SPRINT-020. Detects accessibility of remote HTTP links and existence of local file paths.

### 11.1. Quick Start

```typescript
import {
  checkLinks,
  checkRemoteLinks,
  checkLocalLinks,
  extractLinks,
  checkUrlExists,
} from '@cmtx/asset'

// Top-level unified API: extraction + remote detection + local check
const result = await checkLinks(markdownContent, '/path/to/project', {
  includeLocal: true,
  concurrency: 5,
})
console.log(`${result.remoteExistsCount}/${result.remoteCount} remote URLs exist`)
console.log(`${result.localExistsCount}/${result.localCount} local files exist`)

// Batch detect remote URLs
const remoteResult = await checkRemoteLinks([
  'https://example.com/image1.png',
  'https://example.com/image2.png',
], { concurrency: 3 })

// Check local file existence
const localResult = await checkLocalLinks(
  ['./images/logo.png', '../assets/missing.png'],
  '/path/to/project',
)

// Extract links from text
const links = extractLinks(markdownContent, { includeLocal: true })
console.log(links.remote) // ['https://example.com/image.png', ...]
console.log(links.local)  // ['./images/local.png', ...]

// Check single URL
const urlResult = await checkUrlExists('https://example.com/image.png')
console.log(urlResult.exists) // true/false
```

### 11.2. checkLinks

Extract all links from text and detect accessibility (top-level unified API).

```ts
function checkLinks(
  text: string,
  baseDir: string,
  options?: CheckLinksOptions,
): Promise<CheckLinksResult>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `text` | `string` | Text to check (Markdown/HTML/plain text) |
| `baseDir` | `string` | Base directory (for resolving local relative paths) |
| `options?` | `CheckLinksOptions` | Check options |

#### CheckLinksOptions

| Property | Type | Default | Description |
|:------|:------|:------|:------|
| `pattern?` | `RegExp` | | Custom link matching regex |
| `deduplicate?` | `boolean` | `true` | Whether to deduplicate |
| `filterDomain?` | `string` | | Domain filter: only keep remote URLs matching this domain |
| `includeLocal?` | `boolean` | `false` | Whether to include local path detection |
| `skipLocal?` | `boolean` | `false` | Whether to skip local path check (takes precedence over `includeLocal`) |
| `skipHttp?` | `boolean` | `false` | Whether to skip remote URL check |
| `projectRoot?` | `string` | | Project root directory: fallback for local path resolution when `baseDir` fails |
| `resolveAnchors?` | `boolean` | | Whether to resolve same-document heading anchors (`#anchor`) |
| `timeout?` | `number` | `5000` | Request timeout (milliseconds) |
| `concurrency?` | `number` | `5` | Concurrency for detection |
| `followRedirects?` | `boolean` | `true` | Whether to follow redirects |
| `fetch?` | `typeof fetch` | | Custom fetch function |
| `headers?` | `Record<string, string>` | | Custom request headers |

#### CheckLinksResult

| Property | Type | Description |
|:------|:------|:------|
| `total` | `number` | Total links |
| `remoteCount` | `number` | Remote link count |
| `localCount` | `number` | Local link count |
| `remoteExistsCount` | `number` | Accessible remote links |
| `remoteNotFoundCount` | `number` | Inaccessible remote links |
| `remoteFailedCount` | `number` | Failed remote links (network errors) |
| `localExistsCount` | `number` | Existing local files |
| `localMissingCount` | `number` | Missing local files |
| `results` | `LinkCheckResult[]` | Individual link check results |

### 11.3. checkRemoteLinks

Batch detect accessibility of remote HTTP links.

```ts
function checkRemoteLinks(
  urls: string[],
  options?: CheckRemoteLinksOptions,
): Promise<RemoteCheckResult>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `urls` | `string[]` | Remote URLs to check |
| `options?` | `CheckRemoteLinksOptions` | Check options |

#### CheckRemoteLinksOptions

Extends `CheckUrlExistsOptions`, additionally supports:

| Property | Type | Default | Description |
|:------|:------|:------|:------|
| `concurrency?` | `number` | `5` | Concurrency |
| `continueOnError?` | `boolean` | `true` | Whether to continue on single URL failure |

### 11.4. checkLocalLinks

Check whether local file paths exist.

```ts
function checkLocalLinks(
  paths: string[],
  baseDir: string,
  options?: CheckLocalLinksOptions,
): Promise<LocalCheckResult>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `paths` | `string[]` | Local path list (relative or absolute paths) |
| `baseDir` | `string` | Base directory (for resolving relative paths) |
| `options?` | `CheckLocalLinksOptions` | Check options |

#### CheckLocalLinksOptions

| Property | Type | Description |
|:------|:------|:------|
| `projectRoot?` | `string` | Project root directory: fallback for local path resolution when `baseDir` fails |
| `resolveAnchors?` | `boolean` | Whether to resolve same-document heading anchors (`#anchor`) |
| `sourceText?` | `string` | Source text: needed to extract heading slugs for anchor resolution |

### 11.5. extractLinks

Extract all links from text, separated by remote/local.

Supported link formats:
- Markdown images: `![alt](url)`
- Markdown links: `[text](url)`
- HTML img: `<img src="url">`
- HTML a: `<a href="url">`
- Plain text URLs: `https://example.com/path`

```ts
function extractLinks(
  text: string,
  options?: ExtractLinksOptions,
): ExtractedLinks
```

#### ExtractLinksOptions

| Property | Type | Default | Description |
|:------|:------|:------|:------|
| `pattern?` | `RegExp` | | Custom link matching regex |
| `deduplicate?` | `boolean` | `true` | Whether to deduplicate |
| `filterDomain?` | `string` | | Domain filter |
| `includeLocal?` | `boolean` | `false` | Whether to include local paths |

#### ExtractedLinks

| Property | Type | Description |
|:------|:------|:------|
| `remote` | `string[]` | Remote URL list (http/https) |
| `local` | `string[]` | Local path list |

### 11.6. checkUrlExists

Check whether a single URL exists.

```ts
function checkUrlExists(
  url: string,
  options?: CheckUrlExistsOptions,
): Promise<UrlExistsResult>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `url` | `string` | URL to check |
| `options?` | `CheckUrlExistsOptions` | Check options |

#### CheckUrlExistsOptions

| Property | Type | Default | Description |
|:------|:------|:------|:------|
| `timeout?` | `number` | `5000` | Request timeout (milliseconds) |
| `headers?` | `Record<string, string>` | | Custom request headers |
| `followRedirects?` | `boolean` | `true` | Whether to follow redirects |
| `fetch?` | `typeof fetch` | | Custom fetch function |

#### UrlExistsResult

| Property | Type | Description |
|:------|:------|:------|
| `exists` | `boolean` | Whether the URL is accessible |
| `statusCode?` | `number` | HTTP status code |
| `error?` | `string` | Error message (on network error) |

#### Automatic Fallback Strategy

`checkUrlExists` uses HTTP HEAD requests to detect URL accessibility. When the server does not support HEAD (returns 405 or 501), it automatically falls back to a GET request with `Range: bytes=0-0` header to avoid downloading the full response body.

## 12. References

- Source code: [GitHub - packages/asset](https://github.com/cc01cc/cmtx-project/tree/main/packages/asset)
