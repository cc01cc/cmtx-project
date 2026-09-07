---
title: "Usage Guide"
category: guide
sidebar_group: "命令行工具"
lang: en
---

# Usage Tutorial

## 1. Upload Images to Aliyun OSS

```bash
cmtx image upload ./article.md --provider aliyun-oss --prefix blog/images
```

Authenticate via environment variables (see [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables) for complete variable names):

```bash
CMTX_ALIYUN_ACCESS_KEY_ID=your_key \
CMTX_ALIYUN_ACCESS_KEY_SECRET=your_secret \
CMTX_ALIYUN_BUCKET=my-bucket \
cmtx image upload ./article.md --prefix blog/images
```

### 1.1. presign

```bash
cmtx image presign --url "https://bucket.oss-cn-hangzhou.aliyuncs.com/path/image.png"

cmtx image presign ./article.md --expire 3600
```
