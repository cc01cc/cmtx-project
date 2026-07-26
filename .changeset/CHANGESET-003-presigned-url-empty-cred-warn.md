---
"@cmtx/markdown-it-presigned-url-adapter-nodejs": patch
"@cmtx/markdown-it-presigned-url": patch
---

- `UrlSigner.signUrl` 生成预签名 URL 失败时增加 `console.warn` 输出，确保无 logger 场景也能感知异常
- 修复 `tests/index.test.ts` 中长久被 `it.skip` 跳过的测试用例，确保 markdown 图片签名的 getSignedUrl 调用被覆盖
