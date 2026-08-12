# A01-cmtx Agent Skills 索引

本项目特有的 Agent Skills 位于 `./<name>/SKILL.md`（开放标准位置，兼容工具在本项目根下自动发现；one 根会话按 one/AGENTS.md「Skills 体系」节导航协议使用）。

| Skill | 用途 | 路径 |
|-------|------|------|
| cmtx-monorepo-architect | CMTX monorepo 包边界/职责拆分/依赖方向评审 | `cmtx-monorepo-architect/SKILL.md` |
| code-change-verification | CMTX 代码变更质量门禁验证（build/test/lint/typecheck） | `code-change-verification/SKILL.md` |
| sync-worktree-branch | CMTX main 发布 + worktree 分支同步 | `sync-worktree-branch/SKILL.md` |

维护规则：新增/迁移/删除 skill 必须同步更新本清单；根池通用 skill 不在本清单。
