---
title: "故障排除"
category: guide
sidebar_group: "命令行工具"
sidebar_order: 4
lang: zh-Hans
---

# 故障排查

## 1. 常见问题

### 1.1. 上传失败

检查环境变量是否正确设置（完整变量名见 [CFG-001 配置参考](../CFG-001-configuration-reference.md#1-环境变量)）：

```bash
echo $CMTX_ALIYUN_ACCESS_KEY_ID
echo $CMTX_ALIYUN_BUCKET
```

使用 `--verbose` 标志查看详细日志：

```bash
cmtx image upload ./article.md --verbose
```

### 1.2. 配置文件未找到

```bash
cmtx config init
cmtx image upload ./article.md --config ./cmtx.config.yaml
```

### 1.3. 分析命令无输出

```bash
cmtx analyze images ./docs --depth 2 --output json
```
