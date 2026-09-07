---
title: "@cmtx/storage - Storage Interfaces and Utilities"
category: api
sidebar_order: 5
sidebar_group: "@cmtx/storage"
lang: en
package: "@cmtx/storage"
module: core
status: stable
---

# @cmtx/storage - Storage Interfaces and Utilities

> Unified abstract interfaces for object storage adapters, credential factory, and URL detection utilities, supporting Alibaba Cloud OSS and Tencent Cloud COS.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/storage
```

## 2. Quick Start

```typescript
import {
  type StorageAdapter,
  type AdapterUploadResult,
  type CloudCredentials,
  type AliyunCredentials,
  type TencentCredentials,
  createCredentials,
} from '@cmtx/storage'

// Create Alibaba Cloud OSS credentials
const aliyunCreds = createCredentials('aliyun-oss', {
  accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID,
  accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET,
  bucket: 'my-bucket',
  region: 'oss-cn-hangzhou',
})
console.log(aliyunCreds.provider) // 'aliyun-oss'
```

## 3. Storage Adapter Interface

### 3.1. StorageAdapter

Standard interface that all storage service adapters must implement.

```ts
interface StorageAdapter {
  upload(localPath: string, remotePath: string): Promise<AdapterUploadResult>
  getSignedUrl?(remotePath: string, expires: number, options?: GetSignedUrlOptions): Promise<string>
  uploadBuffer?(key: string, body: Buffer, options?: UploadBufferOptions): Promise<AdapterUploadResult>
  downloadToFile?(remotePath: string, localPath: string): Promise<void>
  getObjectMeta?(remotePath: string): Promise<ObjectMeta>
  exists?(remotePath: string): Promise<boolean>
  buildUrl?(remotePath: string): string
  delete?(remotePath: string): Promise<void>
  list?(prefix?: string): Promise<ObjectMeta[]>
}
```

| Method | Description |
|------|------|
| `upload(localPath, remotePath)` | Upload file to cloud storage |
| `getSignedUrl(remotePath, expires, options?)` | Generate presigned URL |
| `uploadBuffer(key, body, options?)` | Upload file from Buffer |
| `downloadToFile(remotePath, localPath)` | Download remote file to local |
| `getObjectMeta(remotePath)` | Get object metadata |
| `exists(remotePath)` | Check if object exists |
| `buildUrl(remotePath)` | Build full HTTPS access URL |
| `delete(remotePath)` | Delete remote file |
| `list(prefix?)` | List objects under specified prefix |

::: info
`getSignedUrl`, `uploadBuffer`, `downloadToFile`, `getObjectMeta`, `exists`, `buildUrl`, `delete`, and `list` are all optional methods; actual implementation depends on the adapter.
:::


### 3.2. AdapterUploadResult

Upload result type.

| Property | Type | Description |
|:------|:------|:------|
| `name` | `string` | Remote filename |
| `url` | `string` | Accessible HTTPS URL |

### 3.3. UploadBufferOptions

Buffer upload options.

| Property | Type | Description |
|:------|:------|:------|
| `forbidOverwrite?` | `boolean` | Whether to forbid overwriting existing files |
| `contentType?` | `string` | Content type |
| `metadata?` | `Record<string, string>` | Custom metadata |

### 3.4. ObjectMeta

Object metadata.

| Property | Type | Description |
|:------|:------|:------|
| `size` | `number` | File size (bytes) |
| `lastModified` | `Date` | Last modified time |
| `contentType?` | `string` | Content type |
| `etag?` | `string` | ETag |

## 4. Credential Factory

### 4.1. createCredentials

Create credentials based on cloud provider type, supporting creation from config object or falling back to environment variables.

```ts
function createCredentials(
  provider: CloudProvider,
  config?: CredentialConfig,
): CloudCredentials
```

| Parameter | Type | Default | Description |
|:------|:------|:--------|:------|
| `provider` | `CloudProvider` | — | Cloud provider identifier |
| `config` | `CredentialConfig` | `{}` | Credential configuration (fields fall back to environment variables) |

`CloudProvider`: `'aliyun-oss' | 'tencent-cos' | 'aws-s3'`

`CloudCredentials`: `AliyunCredentials | TencentCredentials`

### 4.2. CredentialConfig

Credential configuration, all fields are optional — the factory function falls back to environment variables.

| Property | Type | Description |
|:------|:------|:------|
| `accessKeyId?` | `string` | Alibaba Cloud access key ID |
| `accessKeySecret?` | `string` | Alibaba Cloud access key secret |
| `secretId?` | `string` | Tencent Cloud secret ID |
| `secretKey?` | `string` | Tencent Cloud secret key |
| `region?` | `string` | Region |
| `bucket?` | `string` | Bucket name |

```typescript
// Alibaba Cloud OSS - create from config
const aliyun = createCredentials('aliyun-oss', {
  accessKeyId: 'LTAI5t...',
  accessKeySecret: 'xxx',
  bucket: 'my-bucket',
  region: 'oss-cn-hangzhou',
})

// Tencent Cloud COS - create from environment variables
const tencent = createCredentials('tencent-cos', {})
// Requires: CMTX_TENCENT_SECRET_ID, CMTX_TENCENT_SECRET_KEY, CMTX_TENCENT_BUCKET
```

#### Environment Variables

| Variable | Description |
|------|------|
| `CMTX_ALIYUN_ACCESS_KEY_ID` | Alibaba Cloud access key ID |
| `CMTX_ALIYUN_ACCESS_KEY_SECRET` | Alibaba Cloud access key secret |
| `CMTX_ALIYUN_BUCKET` | Alibaba Cloud bucket name |
| `CMTX_ALIYUN_REGION` | Alibaba Cloud region (default `oss-cn-hangzhou`) |
| `CMTX_TENCENT_SECRET_ID` | Tencent Cloud secret ID |
| `CMTX_TENCENT_SECRET_KEY` | Tencent Cloud secret key |
| `CMTX_TENCENT_BUCKET` | Tencent Cloud bucket (format: `bucketname-appid`) |
| `CMTX_TENCENT_REGION` | Tencent Cloud region (default `ap-guangzhou`) |

## 5. Storage Credential Types

### 5.1. AliyunCredentials

| Property | Type | Description |
|:------|:------|:------|
| `provider` | `'aliyun-oss'` | Cloud provider identifier |
| `accessKeyId` | `string` | Access key ID |
| `accessKeySecret` | `string` | Access key secret |
| `region` | `string` | Region |
| `bucket` | `string` | Bucket name |
| `stsToken?` | `string` | STS temporary credential |

### 5.2. TencentCredentials

| Property | Type | Description |
|:------|:------|:------|
| `provider` | `'tencent-cos'` | Cloud provider identifier |
| `secretId` | `string` | Secret ID |
| `secretKey` | `string` | Secret key |
| `region` | `string` | Region |
| `bucket` | `string` | Bucket name (format: `bucketname-appid`) |
| `sessionToken?` | `string` | STS temporary credential |

### 5.3. CloudStorageConfig

| Property | Type | Description |
|:------|:------|:------|
| `provider` | `CloudProvider` | Cloud provider |
| `bucket` | `string` | Bucket name |
| `region` | `string` | Region |
| `storageId?` | `string` | Storage pool ID |
| `domain?` | `string` | Custom domain |
| `accessKeyId?` | `string` | Access key ID |
| `accessKeySecret?` | `string` | Access key secret |

## 6. URL Detection

### 6.1. isStorageUrl

Determine whether a URL is a cloud storage URL (supports custom domain mapping).

```ts
function isStorageUrl(url: string, options?: StorageUrlDetectOptions): boolean
```

| Parameter | Type | Description |
|:------|:------|:------|
| `url` | `string` | URL to check |
| `options?` | `StorageUrlDetectOptions` | Detection options (supports custom domain mapping) |

```typescript
import { isStorageUrl } from '@cmtx/storage'

isStorageUrl('https://mybucket.oss-cn-hangzhou.aliyuncs.com/image.png') // true
isStorageUrl('https://example.com/image.png') // false

// Custom domain
isStorageUrl('https://cdn.mycompany.com/image.png', {
  customDomains: ['cdn.mycompany.com'],
  domainProviderMap: { 'cdn.mycompany.com': 'aliyun' },
})
// => true
```

## 7. Bundle Upload (Neutral Upload Target)

```typescript
import { uploadBundle } from "@cmtx/storage";

const { key, url } = await uploadBundle("./article.zip", {
    region: "oss-cn-hangzhou",
    bucket: "cc01cc-ew",
    accessKeyId: process.env.OSS_ACCESS_KEY_ID!,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET!,
});
// key is the locator key (e.g. bundles/169...-ab12cd.zip) to paste into EW Admin "Import Bundle"
```

| Function | Signature | Description |
|:------|:------|:------|
| `uploadBundle` | `(localZipPath: string, opts: BundleUploadOptions, explicitKey?: string) => Promise<BundleUploadResult>` | Upload a bundle zip, return the locator key (callers only need the key; the bucket is pinned server-side) |

## 8. References

- Source code: [GitHub - packages/storage/src](https://github.com/cc01cc/cmtx-project/tree/main/packages/storage/src)
- Adapter implementations: [AliyunOSSAdapter](API-storage-adapters.md#31-aliyunossadapter) | [TencentCOSAdapter](API-storage-adapters.md#41-tencentcosadapter)
