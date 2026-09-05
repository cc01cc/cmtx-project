---
title: "Troubleshooting"
category: guide
sidebar_group: "命令行工具"
lang: en
---

# Troubleshooting

## 1. Common Issues

### 1.1. Upload Failure

Check that environment variables are set correctly (see [CFG-001 Configuration Reference](../CFG-001-configuration-reference.md#1-environment-variables) for complete variable names):

```bash
echo $CMTX_ALIYUN_ACCESS_KEY_ID
echo $CMTX_ALIYUN_BUCKET
```

Use the `--verbose` flag to see detailed logs:

```bash
cmtx image upload ./article.md --verbose
```

### 1.2. Configuration File Not Found

```bash
cmtx config init
cmtx image upload ./article.md --config ./cmtx.config.yaml
```

### 1.3. Analyze Command No Output

```bash
cmtx analyze images ./docs --depth 2 --output json
```
