---
title: "@cmtx/storage - Adapter Implementations"
lang: en
package: "@cmtx/storage"
module: adapters
status: stable
---

# @cmtx/storage - Adapter Implementations

> Concrete implementations of the [StorageAdapter](API-storage.md#31-storageadapter) interface, including Alibaba Cloud OSS and Tencent Cloud COS adapters, as well as factory functions.


::: warning
CMTX is still under active development and the API may change with version iterations. If you have questions or find documentation errors, please provide feedback via [GitHub Issues](https://github.com/cc01cc/cmtx-project/issues).
:::

## 1. Installation

```bash
pnpm add @cmtx/storage
```

Additional cloud service SDKs:

```bash
# Alibaba Cloud OSS (optional)
pnpm add ali-oss

# Tencent Cloud COS (optional)
pnpm add cos-nodejs-sdk-v5
```

## 2. Quick Start

```typescript
import { AliyunOSSAdapter } from '@cmtx/storage/adapters/ali-oss'
import { TencentCOSAdapter } from '@cmtx/storage/adapters/tencent-cos'
import { createAdapter } from '@cmtx/storage/adapters/factory'
import OSS from 'ali-oss'
import COS from 'cos-nodejs-sdk-v5'

// Alibaba Cloud OSS
const ossClient = new OSS({
  region: 'oss-cn-hangzhou',
  accessKeyId: 'your-key',
  accessKeySecret: 'your-secret',
  bucket: 'your-bucket',
})
const ossAdapter = new AliyunOSSAdapter(ossClient)
ossAdapter.upload('/local/image.png', 'remote/image.png')
  .then(result => console.log(result.url))

// Tencent Cloud COS
const cosClient = new COS({
  SecretId: 'your-secret-id',
  SecretKey: 'your-secret-key',
})
const cosAdapter = new TencentCOSAdapter(cosClient, {
  bucket: 'my-bucket-1250000000',
  region: 'ap-guangzhou',
})

// Factory function auto-creation
const adapter = await createAdapter({
  provider: 'aliyun-oss',
  accessKeyId: 'your-key',
  accessKeySecret: 'your-secret',
  region: 'oss-cn-hangzhou',
  bucket: 'your-bucket',
})
```

## 3. Alibaba Cloud OSS Adapter

### 3.1. AliyunOSSAdapter

Alibaba Cloud OSS storage adapter, wrapping the `ali-oss` SDK and implementing the [StorageAdapter](API-storage.md#31-storageadapter) interface.

```ts
class AliyunOSSAdapter implements StorageAdapter {
  constructor(client: AliyunOSSClient)
  upload(localPath: string, remotePath: string): Promise<AdapterUploadResult>
  getSignedUrl(remotePath: string, expires: number, options?: GetSignedUrlOptions): Promise<string>
  uploadBuffer(key: string, body: Buffer, options?: UploadBufferOptions): Promise<AdapterUploadResult>
  downloadToFile(remotePath: string, localPath: string): Promise<void>
  getObjectMeta(remotePath: string): Promise<ObjectMeta>
  exists(remotePath: string): Promise<boolean>
  buildUrl(remotePath: string): string
  delete(remotePath: string): Promise<void>
}
```

| Method | Parameters | Return Value | Description |
|:------|:------|:--------|:------|
| `upload` | `localPath: string, remotePath: string` | `Promise<AdapterUploadResult>` | Upload file to OSS |
| `getSignedUrl` | `remotePath: string, expires: number, options?` | `Promise<string>` | Generate presigned URL |
| `uploadBuffer` | `key: string, body: Buffer, options?` | `Promise<AdapterUploadResult>` | Upload from Buffer |
| `downloadToFile` | `remotePath: string, localPath: string` | `Promise<void>` | Download to local file |
| `getObjectMeta` | `remotePath: string` | `Promise<ObjectMeta>` | Get object metadata |
| `exists` | `remotePath: string` | `Promise<boolean>` | Check if object exists |
| `buildUrl` | `remotePath: string` | `string` | Build HTTPS URL |
| `delete` | `remotePath: string` | `Promise<void>` | Delete remote file |

```typescript
import OSS from 'ali-oss'
import { AliyunOSSAdapter } from '@cmtx/storage/adapters/ali-oss'

const client = new OSS({
  region: 'oss-cn-hangzhou',
  accessKeyId: process.env.ALIYUN_OSS_ACCESS_KEY_ID!,
  accessKeySecret: process.env.ALIYUN_OSS_ACCESS_KEY_SECRET!,
  bucket: 'my-bucket',
})

const adapter = new AliyunOSSAdapter(client)

// Upload file
const result = await adapter.upload('/path/to/image.png', 'images/image.png')
console.log(result.url)
// => 'https://my-bucket.oss-cn-hangzhou.aliyuncs.com/images/image.png'

// Presigned URL (1 hour expiration)
const signedUrl = await adapter.getSignedUrl('images/image.png', 3600)

// Browser preview mode
const previewUrl = await adapter.getSignedUrl('images/image.png', 3600, {
  disposition: 'inline',
})

// Buffer upload
const buffer = Buffer.from('...')
const bufResult = await adapter.uploadBuffer('images/photo.png', buffer, {
  forbidOverwrite: true,
  contentType: 'image/png',
})

// Get metadata
const meta = await adapter.getObjectMeta('images/image.png')
console.log(meta.size, meta.lastModified)
```

### 3.2. AliyunOSSClient

Alibaba Cloud OSS client type.

```ts
type AliyunOSSClient = OSS
```

## 4. Tencent Cloud COS Adapter

### 4.1. TencentCOSAdapter

Tencent Cloud COS storage adapter, wrapping the `cos-nodejs-sdk-v5` SDK and implementing the [StorageAdapter](API-storage.md#31-storageadapter) interface.

```ts
class TencentCOSAdapter implements StorageAdapter {
  constructor(client: CosClient, config: TencentCOSAdapterConfig)
  upload(localPath: string, remotePath: string): Promise<AdapterUploadResult>
  getSignedUrl(remotePath: string, expires: number, options?: GetSignedUrlOptions): Promise<string>
  uploadBuffer(key: string, body: Buffer, options?: UploadBufferOptions): Promise<AdapterUploadResult>
  downloadToFile(remotePath: string, localPath: string): Promise<void>
  getObjectMeta(remotePath: string): Promise<ObjectMeta>
  exists(remotePath: string): Promise<boolean>
  buildUrl(key: string): string
  delete(remotePath: string): Promise<void>
}
```

### 4.2. TencentCOSAdapterConfig

Tencent Cloud COS adapter configuration.

| Property | Type | Description |
|:------|:------|:------|
| `bucket` | `string` | Bucket name (format: `bucketname-appid`) |
| `region` | `string` | Region (e.g., `ap-guangzhou`) |

```typescript
import COS from 'cos-nodejs-sdk-v5'
import { TencentCOSAdapter } from '@cmtx/storage/adapters/tencent-cos'

const cos = new COS({
  SecretId: process.env.TENCENT_SECRET_ID!,
  SecretKey: process.env.TENCENT_SECRET_KEY!,
})

const adapter = new TencentCOSAdapter(cos, {
  bucket: 'my-bucket-1250000000',
  region: 'ap-guangzhou',
})

// Upload file
const result = await adapter.upload('/path/to/image.png', 'images/image.png')
console.log(result.url)
// => 'https://my-bucket-1250000000.cos.ap-guangzhou.myqcloud.com/images/image.png'

// Presigned URL
const signedUrl = await adapter.getSignedUrl('images/image.png', 3600)

// Buffer upload
const buffer = Buffer.from('...')
const bufResult = await adapter.uploadBuffer('images/photo.png', buffer, {
  contentType: 'image/png',
})

// Download to local
await adapter.downloadToFile('images/image.png', '/tmp/image.png')

// Get metadata
const meta = await adapter.getObjectMeta('images/image.png')
console.log(meta.size, meta.lastModified)
```

## 5. Factory Function

### 5.1. createAdapter

Automatically create the corresponding storage adapter instance based on credential configuration.

```ts
async function createAdapter(
  credentials: CloudCredentials,
): Promise<StorageAdapter>
```

| Parameter | Type | Description |
|:------|:------|:------|
| `credentials` | `CloudCredentials` | Cloud service credential configuration |

::: tip
The factory function automatically initializes the cloud service SDK client, eliminating the need to manually create `OSS` or `COS` instances.
:::


```typescript
import { createAdapter } from '@cmtx/storage/adapters/factory'

// Alibaba Cloud OSS
const ossAdapter = await createAdapter({
  provider: 'aliyun-oss',
  accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
  accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
  region: 'oss-cn-hangzhou',
  bucket: 'my-bucket',
})

// Tencent Cloud COS
const cosAdapter = await createAdapter({
  provider: 'tencent-cos',
  secretId: process.env.TENCENT_SECRET_ID!,
  secretKey: process.env.TENCENT_SECRET_KEY!,
  region: 'ap-guangzhou',
  bucket: 'my-bucket-1250000000',
})
```

#### Error Handling

Throws an error when an unsupported `provider` is passed:

```typescript
try {
  const adapter = await createAdapter({ provider: 'aws-s3' } as any)
} catch (error) {
  console.error(error.message)
  // 'Unsupported storage provider: aws-s3. Supported providers: aliyun-oss, tencent-cos'
}
```

## 6. References

- See [TypeDoc generated reference](../README.md) for full type definitions
- Source code: [GitHub - packages/storage/src/adapters](https://github.com/cc01cc/cmtx-project/tree/main/packages/storage/src/adapters)
- Core interface: [StorageAdapter](API-storage.md#31-storageadapter)
