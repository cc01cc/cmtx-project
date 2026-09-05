---
title: "@cmtx/rule-engine"
category: guide
lang: zh-Hans
skip_doc_render: true
---

# @cmtx/rule-engine

[![npm version](https://img.shields.io/npm/v/@cmtx/rule-engine.svg)](https://www.npmjs.com/package/@cmtx/rule-engine)
[![License](https://img.shields.io/npm/l/@cmtx/rule-engine.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Markdown 文档处理库 —— 规则引擎、内容变换、元数据管理、跨平台适配。

内含可扩展的内容变换规则集（移除 frontmatter、提升标题层级、添加章节编号、转换图片语法、上传图片等），通过可配置的 Preset 编排执行。适用于 CLI 批量处理、VS Code 集成和 AI Agent（MCP）工作流。

> 完整 API 文档：`pnpm run docs`（生成于 `docs/typedoc/`）

## 1. 安装

```bash
pnpm add @cmtx/rule-engine
```

## 2. Preset 系统

Preset 是按顺序执行的规则集合。通过 Preset 系统实现内容变换和跨平台适配。内置以下预设规则：

| 规则 | 类型 | 说明 |
|------|------|------|
| `fm-validate` | 文本 | 校验 front matter 字段格式 |
| `frontmatter-id` | 文本 | 按 template 生成 ID（`{counter_<id>}/{ff1}/{sha256_N}/{uuid}`）|
| `frontmatter-map` | 文本 | 字段映射/重命名/新增 |
| `frontmatter-slug` | 文本 | Slug 生成（AI/extract/transform 三种策略）|
| `directory-create` | 文件 | 创建目标目录结构 |
| `file-copy` | 文件 | 写入文件 + 解析 asset + 更新关联 |

完整 publish preset 配置示例参见 `.cmtx/config.yaml`。

Preset 是按顺序执行的规则集合（规则名数组或 `PresetConfig`），通过 `engine.executePreset` 编排执行。
内置 14 条规则，按字符串 ID 调用：`strip-frontmatter`、`promote-headings`、`add-section-numbers`、
`upload-images`、`download-images`、`fm-validate`、`frontmatter-map`、`frontmatter-id` 等。

```ts
import { createRuleEngineContext } from "@cmtx/rule-engine";

// 创建引擎 + 服务注册表（upload/download 服务按需通过 options 注册）
const { engine, registry } = createRuleEngineContext();

const result = await engine.executePreset(
    ["strip-frontmatter", "promote-headings", "add-section-numbers", "upload-images"],
    { document: "## Section\nContent", filePath: "", services: registry },
);
console.log(result.content);
```

## 3. Node.js 批处理（`@cmtx/rule-engine/node` 子路径）

```ts
import { publishAndReplaceFile, publishAndReplaceDirectory } from "@cmtx/rule-engine/node";
import { createAdapter } from "@cmtx/storage/adapters/factory";

const adapter = await createAdapter(credentials);

// 单文件：上传图片并替换引用
await publishAndReplaceFile("./article.md", {
    adapter,
    namingTemplate: "{date}/{name}.{ext}",
    prefix: "blog/images",
});

// 目录批量：上传目录内所有 md 的图片
await publishAndReplaceDirectory(["./doc1.md", "./doc2.md"], {
    adapter,
    namingTemplate: "{md5_16}{ext}",
});
```

## 4. 规则引擎

直接使用 RuleEngine 编程式操作（规则一律按字符串 ID 调用，不再导出内置规则对象）：

```ts
import { createDefaultRuleEngine, createRuleEngineContext } from "@cmtx/rule-engine";

const engine = createDefaultRuleEngine();
const { registry } = createRuleEngineContext();

// 单条规则
const r = await engine.executeRule("fm-validate", {
    document: markdown, filePath: "", services: registry,
});

// 预设（字符串数组即 SimplePreset）
const result = await engine.executePreset(
    ["strip-frontmatter", "promote-headings"],
    { document: markdown, filePath: "", services: registry },
);
```

## 5. FF1 格式保留 ID 生成

### 5.1. IdGenerator（位于 `@cmtx/asset`）

```ts
import { IdGenerator } from "@cmtx/asset";
import { loadWASM } from "@cmtx/fpe-wasm";
import { generateCounterValue } from "@cmtx/core";

const generator = new IdGenerator();

// 计数器值格式化（纯函数，无需 CounterService）
const counterValue = generateCounterValue(42, { length: 6, radix: 36 });
// → "000042"

// body-only hash（自动剥离 frontmatter）
const hash = generator.generateHashFromBody("---\ntitle: Test\n---\n\nBody content", "sha256", 8);
// → "a1b2c3d4"

// template 渲染（集成 counter/hash/ff1/uuid）
const rendered = generator.renderTemplateWithContext("{counter_global}-{sha256_8}", {
    counterService: { next: (id) => counterValues[id] ?? 0 },
    counterConfigs: { global: { length: 6, radix: 36 } },
    document: "---\ntitle: Test\n---\n\nBody content",
});
// → "000001-a1b2c3d4"

// FF1 格式保留加密（需先加载 WASM）
await loadWASM();
const encrypted = generator.encryptFF1("ABC123", "your-32-byte-secret-key!!");
// → "X7K9M2"

// 解密
const decrypted = generator.decryptFF1("X7K9M2", "your-32-byte-secret-key!!");
// → "ABC123"

// 传统策略（保持兼容）
generator.generate("uuid");
generator.generate("slug", "Title");
generator.generate("md5", "content");
```

## 6. 开发

```bash
pnpm build      # 构建
pnpm test       # 测试
pnpm lint       # 代码检查
pnpm run docs   # 生成 API 文档
```
