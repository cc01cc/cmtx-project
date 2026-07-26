---
"@cmtx/markdown-it-presigned-url-adapter-nodejs": patch
---

- `UrlSigner.signUrl` 生成预签名 URL 失败时增加 `console.warn` 输出，确保无 logger 场景也能感知异常
