---
title: "@cmtx/core"
category: guide
lang: zh-Hans
skip_doc_render: true
---

# @cmtx/core

[![npm version](https://img.shields.io/npm/v/@cmtx/core.svg)](https://www.npmjs.com/package/@cmtx/core)
[![License](https://img.shields.io/npm/l/@cmtx/core.svg)](https://github.com/cc01cc/cmtx-project/blob/main/LICENSE)

Markdown 纯文本处理核心库 - 图片解析、替换、尺寸调整、元数据操作。

> 文件系统操作（批量读写、删除）由 `@cmtx/asset` 处理（`FileService`、`DeleteService`）。本包为纯文本处理，不涉及文件操作。
>
> 完整 API 文档：`pnpm run docs`（生成于 `docs/typedoc/`）

## 1. 安装

```bash
pnpm add @cmtx/core
```

## 2. 功能模块

### 2.1. 图片解析与格式化

```typescript
import { parseImages, parseFileRefs,
         formatMarkdownImage, formatHtmlImage } from "@cmtx/core";

const images = parseImages(markdown); // 解析 Markdown + HTML 图片
const refs   = parseFileRefs(markdown); // 解析全部文件引用（含非图片附件）
const mdImg = formatMarkdownImage({ src: "../assets/examples/img.png", alt: "desc", title: "标题" });
const htmlImg = formatHtmlImage({ src: "../assets/examples/img.png", alt: "desc", width: "100", height: "100" });
```

### 2.2. 图片筛选

```typescript
import { filterImages } from "@cmtx/core";

const allImages   = filterImages(markdown);
const localImages = filterImages(markdown, { mode: "sourceType", value: "local" });
const webImages   = filterImages(markdown, { mode: "hostname", value: "example.com" });
const pngImages   = filterImages(markdown, { mode: "regex", value: /\.png$/i });
```

### 2.3. 图片替换

```typescript
import { updateImageRefs } from "@cmtx/core";

const result = updateImageRefs(markdown, [
  { field: "src", pattern: /\.png$/, newSrc: (m) => m.replace(/\.png$/, ".webp"),
    newAlt: "updated", newTitle: "new title" },
]);
```

### 2.4. 图片尺寸调整

```typescript
import { setImageDimensions, toHtmlImage } from "@cmtx/core";

const img     = setImageDimensions('<img src="../assets/examples/test.png" width="300">', { width: '500' });  // width="500"
const html    = toHtmlImage("![alt](img.png)");               // <img src="img.png" alt="alt">
const htmlW   = toHtmlImage("![alt](img.png)", { width: '800' });  // <img src="..." width="800">
```

### 2.5. 元数据处理

```typescript
import { extractFrontmatter, extractSectionHeadings,
         extractFrontmatterField, splitFrontmatter,
         convertHeadingToFrontmatter, upsertFrontmatterFields,
         removeFrontmatter, deleteFrontmatterFields,
         parseYamlFrontmatter } from "@cmtx/core";

const meta     = extractFrontmatter(markdown); // frontmatter 字段表（无则 undefined）
const headings = extractSectionHeadings(markdown, { minLevel: 2, maxLevel: 4 });
const tag      = extractFrontmatterField(markdown, "tags"); // 提取指定字段
const parsed   = parseYamlFrontmatter("title: Hello"); // 解析 YAML 字符串

const wf = convertHeadingToFrontmatter(markdown, { format: "yaml", headingLevel: 1 });
const uf = upsertFrontmatterFields(markdown, { title: "New", tags: ["tech"] }, { createIfMissing: true });
```

### 2.6. 章节编号

```typescript
import { addSectionNumbers, removeSectionNumbers } from "@cmtx/core";

const numbered = addSectionNumbers(markdown);   // 添加编号 (## 1. 标题)
const cleaned  = removeSectionNumbers(markdown); // 移除编号
```

### 2.7. 文件引用（FileRef，图片的超集）

```typescript
import { parseFileRefs, filterFileRefs, replaceFileRefs } from "@cmtx/core";

const refs     = parseFileRefs(markdown); // 全部文件引用
const local    = filterFileRefs(markdown, { mode: "sourceType", value: "local" });
const replaced = replaceFileRefs(markdown, [
  { field: "src", pattern: "./old.png", targetRefType: "image", newSrc: "./new.png" },
]);
```

### 2.8. 工具函数

```typescript
import { isWebSource, applyReplacementOps } from "@cmtx/core";

isWebSource("http://cdn.example.com/img.png"); // true
const out = applyReplacementOps(markdown, [
  { field: "src", pattern: /\.png$/, newSrc: "./new.webp" },
]);
```

> 仅导出领域必需的工具函数。源码内部的路径/URL/错误/多正则辅助（`normalizePath`、`CoreError`、
> `findAllMatches` 等）已内部化，不作公开导出（见 `DEV-013 §5.8`）。

### 2.9. 日志与监控

```typescript
import { dummyLogger, consoleLogger, type Logger } from "@cmtx/core";

// 应用层注入自己的 logger 实现（core 只定义 Logger 接口与默认实现）
const logger: Logger = consoleLogger;
logger.info("done");
```

## 3. 与其他包的关系

```
@cmtx/template  --调用-->  @cmtx/core (纯文本处理)
@cmtx/asset     --调用-->  @cmtx/core (纯文本处理)
@cmtx/rule-engine   --调用-->  @cmtx/core (纯文本处理)
```

- **@cmtx/core**：纯文本处理（解析、替换、格式化、元数据）
- **@cmtx/asset/file**：文件系统操作（`FileService.filterImagesFromFile`、`replaceImagesInFile` 等）
- **@cmtx/asset/delete**：文件级删除（DeleteService）

## 4. 开发

```bash
pnpm build      # 构建
pnpm test       # 测试
pnpm test parser    # 特定模块测试
pnpm test filter
pnpm test replace
pnpm test metadata
pnpm test utils
pnpm lint       # 代码检查
pnpm run docs   # 生成 API 文档
```
