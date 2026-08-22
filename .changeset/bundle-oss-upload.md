---
"@cmtx/asset": minor
"@cmtx/storage": minor
"@cmtx/cli": minor
"cmtx-vscode": minor
---

feat: bundle OSS upload (PLAN-180 Phase A)

- `@cmtx/asset`: pack 补 `main_sha256`/`main_size` 与 role，manifest 序列化/解析支持新字段；`unpack` 增加路径穿越防护（`..`/绝对路径/越界）与 SHA-256 校验、zip bomb 限额（maxTotalSize 50MiB / maxAssetCount 200）；新增 `validateBundle`/`inspectBundle`（完整校验/仅预览），单一校验真相源（`validate.ts`）
- `@cmtx/storage`: 新增 `bundle-upload` 中性上传目标（`uploadBundle`，AliyunOSSAdapter 复用，endpoint 可配内网 `cc01cc-ew.oss-cn-hangzhou-internal.aliyuncs.com`，locator 仅 `key`，bucket 服务端 pin）
- `@cmtx/cli`: 新增 `cmtx bundle pack|upload`（pack 复用 asset，upload 走 storage 中性目标，凭证经 env `OSS_ACCESS_KEY_ID/_SECRET`）
- `cmtx-vscode` + `@cmtx/remote` 清理：`@cmtx/remote` 未发布可直接删除（`packages/remote`、`DEV-017`、`USR-003`、`src/remote`）；`cmtx-vscode` 移除 Remote Workspace 视图/命令/配置（见 PLAN-180 M2b，已物理删除）
