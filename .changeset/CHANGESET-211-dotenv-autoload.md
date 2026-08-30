---
"@cmtx/asset": minor
"@cmtx/cli": patch
---

- 配置加载新增 `.env` 自动加载：加载 `cmtx.config.yaml` / `.cmtx/config.yaml` 时自动注入项目根 `.env` 与 `.cmtx/.env`，`process.env` 始终优先，配置中的 `${ENV_VAR}` 无需手动 `export`
- 移除遗留的 `.cmtxrc.json` 配置入口，`image delete` / `image cleanup` 统一改用 `@cmtx/asset/config` 的 `ConfigLoader`
