---
"@cmtx/cli": minor
---

- `cmtx image upload` 新增 `--files <paths>` 选项，支持直接上传单张/多张图片文件
- `cmtx image upload` 新增 `--from-clipboard` 选项，支持从系统剪切板读取图片并上传
- `cmtx image upload` 新增 `--target <name>` 选项，支持运行时选择 `storages` 配置中的存储池
- 上传成功后最后一张图片的 URL 自动复制到系统剪切板
- 修复 vitest 配置，E2E 子进程竞争导致 flaky 超时问题
