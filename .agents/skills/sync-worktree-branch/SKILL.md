---
name: sync-worktree-branch
description: CMTX 项目 main 发布，大量变更按逻辑分组创建提交，worktree 分支同步。机械发布使用 public-sync skill。 [Scope: CMTX]
keywords:
    - cmtx
    - worktree
    - commit organization
    - publish to main
    - branch sync
    - commit grouping
    - rsync
---

# CMTX Main 分支提交组织与同步 Skill

> 适用场景：在 CMTX 项目的 worktree 结构中，处理 main 分支上大量未提交变更，按逻辑分组创建干净的 commit 序列。

## 核心原则：开发流向

**始终只编辑 `internal/develop`**，然后通过 `public-sync` skill 同步到 `main`。

编辑 → [internal/develop] → public-sync → [worktrees/main] → commit → push
```

不要直接在 `main` 上修改再回同步到 `internal/develop`——这会导致文档引用不同步等问题。

## 场景：main 上已有大量未提交变更

当 main 的 worktree 因各种原因积累了未提交变更（如 rsync 同步后的增量、之前的临时编辑），需要处理这批变更时，按以下流程分组提交。

### Phase 1: 全局评估

```bash
# 了解完整变更范围
git status
git diff --stat
git diff --name-status            # 看操作类型（M/A/D/R）
```

**关键信息**：
- 总文件数、新增/删除/修改/重命名各多少
- 涉及哪些包或目录
- 是否有整包删除和新增（可能是重命名）

### Phase 2: 按目录/主题分类

将变更文件按逻辑主题分组。典型分组维度：

| 分组维度 | 例子 |
|----------|------|
| 包级重构 | `packages/publish/` → `packages/rule-engine/` |
| 子模块重构 | `packages/asset/` 的上传管道重构 |
| 命令行接口 | `packages/cli/` 的命令增删 |
| 编辑器扩展 | `packages/vscode-extension/` 的新命令 |
| 基础设施 | 根 `package.json`、`tsconfig.json`、`pnpm-workspace.yaml` |
| 文档 | `docs/` 下所有变更 |
| CHANGELOG | 各包的 `CHANGELOG.md` |

**操作方法**：

```bash
# 方法 A：按目录先粗略分组
git status --short | grep '^ M.*packages/asset'   # asset 包修改
git status --short | grep '^ D.*packages/cli'     # CLI 包删除
git status --short | grep '^??.*packages/'         # 未跟踪的新文件

# 方法 B：按文件扩展名
git status --short | grep 'CHANGELOG'  # 所有 changelog

# 方法 C：列出所有操作类型分布
git diff --name-status | awk '{print $1}' | sort | uniq -c | sort -rn
```

### Phase 3: 识别关联关系

检查文件之间的依赖关系，避免把需要一起提交的改动拆散：

```bash
# 检查某个文件的 diff 是否涉及跨包引用
git diff HEAD -- tsconfig.json       # 包路径引用 → 与包重命名一起提交
git diff HEAD -- README.md           # 包名引用 → 与包重命名一起提交

# 检查重命名关联（git 自动检测）
git status --short | grep '^R'
# R 表示 git 识别为重命名——应放在同一提交
```

**注意事项**：
- `tsconfig.json` 的 `references` 路径 → 随包重命名提交
- 根 `README.md` 的包名表格 → 随包重命名提交
- `pnpm-workspace.yaml` 的 `packages` 列表 → 可独立提交
- 各包 `package.json` 的 `name` 和 `dependencies` → 随包重命名提交

### Phase 4: 确定提交顺序

提交必须按依赖顺序排列：

| 顺序 | 原则 | 例子 |
|------|------|------|
| 1 | 基础设施（不依赖任何包） | `.npmrc`、`typedoc.*`、`scripts/` |
| 2 | 包重命名/删除（会影响其他包的引用） | `packages/publish/` → `packages/rule-engine/` + `tsconfig.json` |
| 3 | 核心包重构 | `packages/core/`、`packages/asset/` |
| 4 | 应用层重构 | `packages/cli/`、`packages/vscode-extension/` |
| 5 | 独立包更新 | `packages/template/`、`packages/storage/` |
| 6 | 文档 | `docs/` 下所有 `.md` 文件 |
| 7 | lockfile | `pnpm-lock.yaml`（最后，汇总所有依赖变更） |

### Phase 5: 逐一提交（含敏感信息检查）

每提交一组变更前，**必须**先扫描 staged diff 中是否包含敏感信息：

```bash
# 1. 先 staging 目标文件
git add <group-files>

# 2. 扫描 staging 区中的敏感信息模式
git diff --cached | grep -n -E '(encryptionKey|secret|password|token|apiKey|accessKey|private_key|credential|AKID|secretId|secretKey|sk-|sk_test)' -i || echo "No secrets in this batch"
```

确认无敏感信息后再提交：

```bash
git commit -m "<type>(<scope>): <description>

- <bullet point 1>
- <bullet point 2>"
```

<!-- ref: "FB01 code-01/02-产品体验馆/!tdprez-git/git-01-rule-02-commit.md" -->
**commit message 规范**见 FB01 该文档（含 11 种 type、格式、hooks）。

### Phase 5.5: 全局敏感信息复核

所有 commit 完成后、进行最终验证前，对本次发布所有变更做全覆盖扫描：

```bash
# 对整个发布范围扫描（从 base commit 到 HEAD）
base=<THE_BASE_COMMIT_BEFORE_YOUR_FIRST_COMMIT>
git diff "$base" HEAD | grep -n -E \
  '(encryptionKey[^"'"'"']*(staging|test|dev)|aws_secret|sk-[a-zA-Z0-9]{20,}|-----BEGIN.*PRIVATE KEY)' -i || true

# 对新增文件的独立扫描（git diff 不覆盖新文件内容）
git ls-files --others --exclude-standard | xargs -I{} sh -c \
  'if grep -qE "(encryptionKey|secret|password|token|apiKey|accessKey)" "{}" 2>/dev/null; then echo "[WARN] {}"; fi'
```

如发现敏感内容，回退对应 commit 并修正后再继续。

### Phase 6: 验证

```bash
git log --oneline -15    # 审查提交序列
git diff --stat <base> HEAD   # 确认总变更量正确
git status                # 确认工作区干净
```

## 敏感信息泄露防范

### 常见泄露模式

| 模式 | 误报率高场景 | 检查重点 |
|------|-------------|---------|
| 硬编码 `encryptionKey` | 类型定义、README 示例中的占位符 | 测试文件中的 fixture 值、文档中的真实示例 |
| `sk-` 开头字符串 | OpenAI/DeepSeek 等 API key 格式 | 测试配置中的 mock key（用 `sk-test-*` 前缀） |
| `accessKeyId`/`accessKeySecret` | 接口类型定义、环境变量引用 | 直接赋值的字符串字面量（非 `process.env`/`${VAR}` 引用） |
| 密钥文件内容 | PEM 密钥格式文档示例 | `-----BEGIN` 开头的内容，确认是占位符还是真实密钥 |
| `.env` 或配置中的内联凭证 | 合法的 CI 凭证注入 | 被误提交的 `.env` 文件或 `test-config.json` |

### 检查技巧

**1. 用上下文区分类型定义 vs 真实值**

类型/接口定义（安全）：
```typescript
interface Config {
    encryptionKey: string;  // 字段名，不是值
}
```

文档示例中的占位符（安全）：
```typescript
encryptionKey: "your-32-byte-secret-key!!"  // 明确的占位符标记
```

测试 fixture（通常安全，但需要确认是 mock 数据）：
```typescript
encryptionKey: "test-secret-key-32-bytes!"  // test- 前缀标记
```

**2. 环境变量引用模式（安全）**

```
accessKeyId: "${CMTX_ALIYUN_ACCESS_KEY_ID}"     # 占位符引用 ✓
accessKeySecret: process.env.CMTX_ALIYUN_SECRET  # env 引用 ✓
```

**3. 高怀疑度模式（必须人工确认）**

```
accessKeyId: "LTAI5t..."                 # 看起来像真实 AK
secret: "sk-1234567890abcdef1234567890"  # 非 test 前缀的 sk-
```

**4. 扫描新增文件尤其重要**

`git diff` 不覆盖新增文件（untracked），需要额外扫描：

```bash
git ls-files --others --exclude-standard | xargs grep -lnE \
  '(encryptionKey|secret|password|apiKey|accessKey|sk-)' 2>/dev/null
```

**5. 目录级批量检查**

对特定目录做集中扫描：

```bash
# 检查所有 staged 的 .ts/.json/.md 文件
git diff --cached --name-only -- '*.ts' '*.json' '*.md' | \
  xargs grep -nE '(encryptionKey[^"'"'"']*["'"'"'][a-zA-Z0-9]{16,})' 2>/dev/null
```

### 黄金原则

| 原则 | 说明 |
|------|------|
| 类型定义不告警 | `encryptionKey: string` 这类字段声明不产生告警 |
| 环境变量不告警 | `${VAR}` 和 `process.env.VAR` 不产生告警 |
| 测试前缀不告警 | `test-`、`dev-`、`example-` 前缀的不产生告警 |
| 真实密钥必须告警 | 无 env 引用、无占位符标记的字符串字面量 |

## 实战经验

### 提交粒度口诀

```
基础设施单独交 → 重命名一起走 → 包级改动按目录 → 锁文件最后交
```

### 文档引用是盲区

`git diff --name-only <target>..<source> -- '**/*.ts' '**/*.json'` 只检查源码。包名替换还会影响 `.md` 文档，必须单独扫描：

```bash
grep -rl '旧包名' . --include="*.md" 2>/dev/null | grep -v node_modules
```

### git 自动识别 rename

目录整体移动时（如 `packages/publish/` → `packages/rule-engine/`），用 `git add` 而非 `git rm` 让 git 自动检测 rename：

```
R  packages/publish/package.json -> packages/rule-engine/package.json
```

触发条件：文件内容相似度 >50%，且 rename 和 delete 在同一 staging 操作中。

## 正确同步工作流

当需要在 `internal/develop` 和 `main` 之间同步时，正确的方式是：

```bash
# 1. 确认在 internal/develop 上
git branch --show-current  # → internal/develop

# 2. 运行发布脚本（使用 `public-sync` skill）
# 详见 .agents/skills/public-sync/SKILL.md

# 3. 进入 worktree 检查
cd worktrees/main
git diff --stat            # 查看变更量
git status --short         # 查看具体变更

# 4. 按上述提交组织流程分组合并提交
```

## 相关资源

- `.agents/skills/public-sync/SKILL.md` - 统一发布 skill（白名单 + rsync + worktree）
