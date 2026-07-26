---
"@cmtx/core": patch
"@cmtx/asset": patch
"@cmtx/rule-engine": patch
---

- 升级 js-yaml 依赖至 5.2.2，适配 API 变更（`quotingType` → `quoteStyle`，`import yaml` → `import * as yaml`）
- 移除 `@types/js-yaml` 依赖（js-yaml 5 已内置类型声明）
