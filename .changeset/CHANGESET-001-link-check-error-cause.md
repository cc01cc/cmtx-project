---
"@cmtx/asset": patch
---

- 错误根因透传：`checkUrlExists` / `checkRemoteLinks` / `checkLinks` 网络错误时返回完整 cause 链（如 `fetch failed: connect ECONNREFUSED 1.2.3.4:443`），不再仅有 `fetch failed`
- 响应头暴露：`UrlExistsResult` / `RemoteLinkResult` / `LinkCheckResult` 新增可选字段 `responseHeaders`、`redirected`、`finalUrl`，消费方可识别 CDN 限流、重定向循环等边缘场景
- 405/501 降级超时隔离：GET 降级使用独立 AbortController，HEAD 耗时不再计入 GET 降级超时
