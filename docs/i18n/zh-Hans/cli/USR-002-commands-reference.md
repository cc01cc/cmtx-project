---
title: "命令参考"
category: guide
sidebar_group: "命令行工具"
sidebar_order: 2
lang: zh-Hans
---

# 命令参考

## 1. analyze - 资源分析命令组

资源分析相关命令的入口。

```bash
cmtx analyze <command>
```

子命令：

| 子命令 | 说明 |
|--------|------|
| `images` | 扫描和分析目录中的图片 |
| `links` | 检测文件或标准输入中的链接可访问性 |
| `check-url` | 检测单个 URL 的可访问性 |

### 1.1. analyze images - 扫描和分析

扫描目录中的 Markdown 文件，提取图片引用并按图片聚合。

输出以**图片为聚合单位**：每张图片汇总它的总引用次数、引用文件列表、本地文件大小。
同一图片在同一文件中的多次引用会分别记录，不按文件去重。

```bash
cmtx analyze images <searchDir> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--depth` | `-d` | number | 递归深度（all \| 0-N） |
| `--extensions` | `-e` | string | 允许的扩展名，逗号分隔 |
| `--maxSize` | `-m` | number | 最大文件大小（字节） |
| `--output` | `-o` | string | 输出格式：json \| table \| plain |

输出示例（table 格式）：

```
Analyze Result

  Image                            Size      Refs  Files
  ------------------------------ ---------- ------ ------
  assets/photo.png                100.0 KB      3      2
  images/diagram.jpg              140.0 KB      2      1

Summary: 2 images, 0 skipped, 240.0 KB total, 5 references, 3 md files

Reference Details:
  assets/photo.png
    docs/intro.md  (1)
    docs/guide.md  (2)
  images/diagram.jpg
    docs/guide.md  (2)
```

输出格式说明：

- `Refs`：该图片在所有 md 文件中出现的总引用次数（0 = 孤立图片）
- `Files`：引用了该图片的 md 文件数（去重后）
- `Status`：`[orphan]` 标记表示该图片未被任何 md 文件引用
- Reference Details 中 `[orphan]` 标记表示孤立图片，无引用详情
- `fileSize` 仅对本地存在的图片有效，无本地文件时显示为 `-`
- `--extensions` 控制扫描的图片文件类型，默认 `png,jpg,jpeg,gif,svg,webp`
- `--maxSize` 过滤超过指定大小的图片（对引用图片和孤立图片均生效）

### 1.2. analyze links - 检测链接可访问性

检测 Markdown 文件、目录或标准输入中的链接（远程 URL 和本地路径）是否可访问。

支持三种输入模式：
- **文件模式**：指定文件路径，读取文件内容并检测其中的链接
- **目录模式**：指定目录路径，递归扫描 `.md` 文件并聚合结果
- **stdin 模式**：使用 `--stdin` 从标准输入读取内容

```bash
cmtx analyze links [filePath] [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `--stdin` | | boolean | | 从标准输入读取内容 |
| `--output` | `-o` | string | `table` | 输出格式：json \| table \| plain |
| `--concurrency` | `-c` | number | `5` | 并发检测数 |
| `--timeout` | `-t` | number | `5000` | 请求超时（毫秒） |
| `--skip-local` | | boolean | `false` | 跳过本地文件路径检查 |
| `--skip-http` | | boolean | `false` | 跳过 HTTP URL 可达性检查 |
| `--skip-code-blocks` | | boolean | `false` | 跳过 fenced/indented/inline code 中的链接 |
| `--resolve-anchors` | | boolean | `false` | 解析 heading anchor（完全复用 github-slugger 规则） |
| `--project-root` | | string | `process.cwd()` | 本地路径按当前文件解析失败时回退到项目根 |
| `--depth` | `-d` | number | `Infinity` | 目录扫描递归深度 |
| `--glob` | | string | `**/*.md` | 目录扫描文件匹配模式 |
| `--filter-domain` | | string | | 只检测指定域名的 URL |
| `--strict` | | boolean | `false` | 严格模式：存在不可访问链接时退出码为 1 |

> **注意**：`--include-local` 已废弃。从本版本起，本地链接默认会被检测；如需恢复旧行为（只检测远程链接），请使用 `--skip-local`。

输出示例（table 格式，目录扫描）：

```
docs/i18n/zh-Hans/mcp-server/README.md
  [local] ../../docs/CFG-001.md -> MISSING

docs/i18n/zh-Hans/asset/README.md
  [local] ../../docs/CFG-001.md -> MISSING

Summary: 64 files scanned, 156 links checked, 2 broken links found
```

使用示例：

```bash
# 检测文件中的链接（默认同时检测远程和本地）
cmtx analyze links ./docs/article.md

# 只检测远程链接
cmtx analyze links ./docs/article.md --skip-local

# 跳过网络请求，只检测本地死链
cmtx analyze links ./docs/article.md --skip-http

# 扫描目录（跳过代码块中的示例链接，解析 heading anchor）
cmtx analyze links ./docs/i18n/zh-Hans --skip-http --skip-code-blocks --resolve-anchors

# 指定项目根，用于扫描子目录时解析越界相对路径
cmtx analyze links ./docs/i18n/zh-Hans/cli --skip-http --project-root .

# 只检测当前目录 .md
cmtx analyze links ./docs --depth 0

# 只检测指定域名的链接
cmtx analyze links ./docs/article.md --filter-domain example.com

# 从 stdin 读取内容
cat ./docs/article.md | cmtx analyze links --stdin

# CI 场景：存在死链时返回退出码 1
cmtx analyze links ./docs/article.md --strict
```

### 1.3. analyze check-url - 检测单个 URL

检测单个 URL 的可访问性，不依赖文件内容。

```bash
cmtx analyze check-url <url> [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `--output` | `-o` | string | `table` | 输出格式：json \| table \| plain |
| `--timeout` | `-t` | number | `5000` | 请求超时（毫秒） |
| `--strict` | | boolean | `false` | 严格模式：URL 不可访问时退出码为 1 |

使用示例：

```bash
# 检测单个 URL
cmtx analyze check-url https://example.com/image.png

# CI 场景：URL 不可访问时返回退出码 1
cmtx analyze check-url https://example.com/missing.png --strict

# JSON 格式输出
cmtx analyze check-url https://example.com/image.png --output json
```

## 2. image download - 下载远程图片

从 Markdown 文件中提取远程图片并下载到本地。

```bash
cmtx image download <input> --output-dir <dir> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--output-dir` | `-o` | string | 输出目录（必填） |
| `--domain` | `-d` | string | 只下载指定域名的图片 |
| `--naming-template` | `-n` | string | 文件命名模板 |
| `--concurrency` | `-c` | number | 并发数 |
| `--overwrite` | | boolean | 覆盖已存在的文件 |
| `--dry-run` | | boolean | 预览模式 |
| `--verbose` | `-v` | boolean | 详细输出 |

## 3. image upload - 上传图片

上传本地图片到对象存储。支持三种互斥模式：

- **Markdown 模式**（默认）：上传 Markdown 文件中的图片引用并替换
- **文件模式**（`--files`）：直接上传指定图片文件路径
- **剪切板模式**（`--from-clipboard`）：读取系统剪切板图片并上传

```bash
cmtx image upload [filePath] [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--files` | | string[] | 直接上传的图片文件路径列表，可指定多个 |
| `--from-clipboard` | | boolean | 从系统剪切板上传图片 |
| `--target` | | string | 存储池名称（对应 cmtx.config.yaml 中的 storages 配置） |
| `--config` | `-c` | string | 配置文件路径 |
| `--provider` | `-p` | string | 云存储提供商（aliyun-oss \| tencent-cos） |
| `--region` | | string | 存储区域，如 oss-cn-hangzhou |
| `--bucket` | | string | 存储桶名称 |
| `--prefix` | | string | 远程路径前缀 |
| `--conflict-strategy` | | string | 冲突策略（skip \| overwrite） |
| `--verbose` | `-v` | boolean | 详细输出 |

上传成功后，最后一张图片的 URL 会自动复制到系统剪切板。

**示例**：

```bash
# Markdown 模式（传统方式）
cmtx image upload article.md

# 文件模式：上传单张图片
cmtx image upload --files screenshot.png

# 文件模式：上传多张图片
cmtx image upload --files image1.png image2.jpg

# 剪切板模式
cmtx image upload --from-clipboard

# 指定存储池
cmtx image upload --files logo.png --target blog
```

## 4. image compress - 压缩图片

压缩图片文件（JPEG/PNG/WebP/AVIF），支持单文件或目录批量压缩。需要安装 `sharp`（`pnpm add sharp`）。

```bash
cmtx image compress <path> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--quality` | `-q` | number | 压缩质量 1-100（默认读配置文件或 80） |
| `--format` | `-f` | string | 目标格式（original \| jpeg \| png \| webp \| avif） |
| `--output` | `-o` | string | 输出目录（不指定则覆盖原文件） |
| `--config` | `-c` | string | 配置文件路径 |
| `--verbose` | `-v` | boolean | 详细输出 |

**示例**：

```bash
# 压缩单张图片
cmtx image compress photo.jpg

# 压缩目录下所有图片，输出到新目录
cmtx image compress ./images/ --output ./compressed/

# 指定质量格式
cmtx image compress ./images/ --quality 60 --format webp
```

## 5. image resize - 调整图片尺寸

调整 Markdown 文件中图片的尺寸，支持 OSS/COS 服务端缩放和客户端 img 属性缩放。

```bash
cmtx image resize <filePath> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--width` | `-w` | string | 目标宽度（像素或百分比，如 400 或 60%） |
| `--height` | | string | 目标高度（像素或 auto） |
| `--widths` | | string | 可用宽度列表（逗号分隔，如 360,480,640,800） |
| `--direction` | `-d` | string | 缩放方向（in: 放大, out: 缩小） |
| `--domains` | | string | 服务端缩放域名配置 JSON |
| `--config` | `-c` | string | 配置文件路径 |
| `--verbose` | `-v` | boolean | 详细输出 |

**示例**：

```bash
# 设置图片宽度为 800px
cmtx image resize article.md --width 800

# 使用宽度列表 + 方向选择
cmtx image resize article.md --widths 360,480,640,800 --direction out
```

## 6. image delete - 删除图片

安全删除指定图片（引用检查 + 支持批量）。

```bash
cmtx image delete <imagePath..> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--strategy` | `-s` | string | 删除策略（trash \| move \| hard-delete） |
| `--force` | `-f` | boolean | 强制删除（跳过引用检查） |
| `--remove-references` | `-r` | boolean | 从引用的 Markdown 文件中移除图片标记 |
| `--move-dir` | | string | move 策略的目标目录 |
| `--dry-run` | | boolean | 预览模式 |
| `--yes` | `-y` | boolean | 自动确认 |

## 7. format - Markdown 与 HTML 转换

在 Markdown 图片和 HTML 图片语法之间转换。

```bash
cmtx format <filePath> --to <markdown|html> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--to` | `-t` | string | 目标格式：markdown \| html（必填） |
| `--output` | `-o` | string | 输出文件路径 |
| `--width` | | string | 设置 HTML img 的 width |
| `--height` | | string | 设置 HTML img 的 height |
| `--in-place` | `-i` | boolean | 直接修改原文件 |
| `--dry-run` | `-d` | boolean | 预览模式 |
| `--verbose` | `-v` | boolean | 详细输出 |

## 8. image copy - 复制远程图片

将远程图片从一个对象存储复制到另一个，并更新 Markdown 引用。

```bash
cmtx image copy <filePath> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--config` | `-c` | string | 配置文件路径 |
| `--dry-run` | `-d` | boolean | 预览模式 |
| `--concurrency` | `-n` | number | 并发数 |
| `--verbose` | `-v` | boolean | 详细输出 |
| `--provider` | | string | 目标云存储提供商 |
| `--source-access-key-id` | | string | 源 accessKeyId |
| `--source-access-key-secret` | | string | 源 accessKeySecret |
| `--source-region` | | string | 源存储区域 |
| `--source-bucket` | | string | 源存储桶 |
| `--target-access-key-id` | | string | 目标 accessKeyId |
| `--target-access-key-secret` | | string | 目标 accessKeySecret |
| `--target-region` | | string | 目标存储区域 |
| `--target-bucket` | | string | 目标存储桶 |
| `--target-domain` | | string | 目标自定义域名 |
| `--prefix` | `-p` | string | 目标路径前缀 |
| `--naming-template` | `-t` | string | 命名模板 |
| `--overwrite` | | boolean | 覆盖已存在文件 |
| `--temp-dir` | | string | 临时目录 |
| `--format` | `-f` | string | 输出格式：json \| table \| plain |

> 未指定 `--config` 时自动向上遍历目录查找 `cmtx.config.yaml` 或 `.cmtx/config.yaml`；`--provider` 仅在无配置文件回退分支有效，有配置文件时以文件 `adapter` 为准。

## 9. image move - 移动远程图片

移动 Markdown 文件中的远程图片到目标存储（源文件删除）。

```bash
cmtx image move <filePath> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--config` | `-c` | string | 配置文件路径 |
| `--provider` | | string | 云存储提供商（aliyun-oss \| tencent-cos） |
| `--source-access-key-id` | | string | 源存储访问密钥 ID |
| `--source-access-key-secret` | | string | 源存储访问密钥 Secret |
| `--source-region` | | string | 源存储区域 |
| `--source-bucket` | | string | 源存储桶 |
| `--target-access-key-id` | | string | 目标存储访问密钥 ID |
| `--target-access-key-secret` | | string | 目标存储访问密钥 Secret |
| `--target-region` | | string | 目标存储区域 |
| `--target-bucket` | | string | 目标存储桶 |
| `--target-domain` | | string | 目标自定义域名 |
| `--prefix` | `-p` | string | 目标路径前缀 |
| `--naming-template` | `-t` | string | 命名模板 |
| `--concurrency` | `-n` | number | 并发数 |
| `--overwrite` | | boolean | 是否覆盖已存在的文件 |
| `--temp-dir` | | string | 临时目录路径 |
| `--dry-run` | `-d` | boolean | 预览模式 |
| `--verbose` | `-v` | boolean | 详细输出 |
| `--quiet` | `-q` | boolean | 静默模式 |
| `--format` | `-f` | string | 输出格式（json \| table \| plain） |

> 未指定 `--config` 时自动向上遍历目录查找 `cmtx.config.yaml` 或 `.cmtx/config.yaml`；`--provider` 仅在无配置文件回退分支有效，有配置文件时以文件 `adapter` 为准。

## 10. image cleanup - 清理未引用图片

清理目录下所有未被 Markdown 文件引用的图片。先扫描目录识别 orphan 图片，再逐个删除。

```bash
cmtx image cleanup [searchDir] [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `<searchDir>` | | string | | 要清理的图片目录 |
| `--strategy` | `-s` | string | `trash` | 删除策略：trash \| move \| hard-delete |
| `--dry-run` | | boolean | `false` | 预览模式，不实际删除 |
| `--force` | `-f` | boolean | `false` | 强制删除（跳过确认） |
| `--yes` | `-y` | boolean | `false` | 自动确认 |
| `--move-dir` | | string | | move 策略的目标目录 |
| `--extensions` | `-e` | string | | 图片扩展名过滤，逗号分隔 |
| `--max-size` | `-m` | number | | 最大文件大小（字节），超出跳过 |
| `--output` | `-o` | string | `table` | 输出格式：json \| table \| plain |

## 11. image presign - 生成预签名 URL

为云存储中的图片生成预签名 URL。

```bash
cmtx image presign [input] [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--url` | `-u` | string | 单个图片 URL |
| `--expires` | `-e` | number | 过期时间（秒） |
| `--provider` | `-p` | string | 云存储提供商 |
| `--config` | `-c` | string | 配置文件路径 |
| `--verbose` | `-v` | boolean | 详细输出 |

## 12. section-numbers add - 添加章节编号

为 Markdown 标题自动添加层级编号（如 `## 1. 标题`）。支持从配置文件加载 `add-section-numbers` 规则配置，CLI 参数可覆盖配置值。

```bash
cmtx section-numbers add <filePath> [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `--config` | `-c` | string | | 配置文件路径 |
| `--min-level` | | number | 2 | 最小标题等级 |
| `--max-level` | | number | 6 | 最大标题等级 |
| `--start-level` | | number | 2 | 起始层级 |
| `--separator` | | string | `.` | 编号分隔符 |
| `--output` | `-o` | string | | 输出文件路径（默认覆盖原文件） |
| `--in-place` | `-i` | boolean | `false` | 原地修改文件 |
| `--dry-run` | `-d` | boolean | `false` | 预览模式 |
| `--verbose` | `-v` | boolean | `false` | 详细输出 |

配置加载优先级：CLI 参数 > 配置文件 > 默认值。未指定 `--config` 时自动向上遍历目录查找 `cmtx.config.yaml` 或 `.cmtx/config.yaml`。

示例：

```bash
# 为 h2-h6 添加编号，原地修改
cmtx section-numbers add ./docs/article.md --in-place

# 仅对 h2-h3 添加编号，使用自定义分隔符
cmtx section-numbers add ./docs/article.md --min-level 2 --max-level 3 --separator "-" --in-place

# 使用配置文件
cmtx section-numbers add ./docs/article.md --config ./cmtx.config.yaml --in-place

# 预览结果
cmtx section-numbers add ./docs/article.md --dry-run
```

## 13. section-numbers remove - 移除章节编号

移除 Markdown 标题中的章节编号。支持从配置文件加载 `remove-section-numbers` 规则配置，CLI 参数可覆盖配置值。

```bash
cmtx section-numbers remove <filePath> [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `--config` | `-c` | string | | 配置文件路径 |
| `--min-level` | | number | 1 | 最小标题等级 |
| `--max-level` | | number | 6 | 最大标题等级 |
| `--output` | `-o` | string | | 输出文件路径（默认覆盖原文件） |
| `--in-place` | `-i` | boolean | `false` | 原地修改文件 |
| `--dry-run` | `-d` | boolean | `false` | 预览模式 |
| `--verbose` | `-v` | boolean | `false` | 详细输出 |

配置加载优先级：CLI 参数 > 配置文件 > 默认值。未指定 `--config` 时自动向上遍历目录查找 `cmtx.config.yaml` 或 `.cmtx/config.yaml`。

示例：

```bash
# 移除所有标题的编号
cmtx section-numbers remove ./docs/article.md --in-place

# 使用配置文件
cmtx section-numbers remove ./docs/article.md --config ./cmtx.config.yaml --in-place

# 输出到新文件
cmtx section-numbers remove ./docs/article.md --output ./docs/clean.md
```

## 14. publish - 执行 preset 处理文档

按 preset 配置处理文档，支持发布（prototype 创建）、平台适配（wechat/zhihu 等预设）等场景。

```bash
cmtx publish <input> --preset wechat --to-dir ./output
```

### 14.1. publish 预设（文档发布）

创建目录、适配 front matter、复制 asset、更新关联：

```bash
cmtx publish <input> --to-dir <dir> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `<input>` | | string | 文件/目录/glob 路径 |
| `--to-dir` | `-t` | string | 目标目录 |
| `--preset` | | string | preset 名称（默认：publish） |
| `--dry-run` | `-d` | boolean | 预览不写入 |
| `--verbose` | `-v` | boolean | 详细输出 |
| `--force` | | boolean | 覆盖已存在 |

## 15. config - 配置管理

查看和管理 CLI 配置。

```bash
cmtx config <action> [options]
```

| 子命令 | 说明 |
|--------|------|
| `init` | 创建默认配置文件 |
| `show` | 显示默认配置模板 |

### 15.1. config init

创建默认配置文件。

```bash
cmtx config init [options]
```

| 选项 | 别名 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `--output-file` | `-o` | string | `cmtx.config.yaml` | 输出文件名 |
| `--force` | `-f` | boolean | `false` | 强制覆盖已存在的文件 |

### 15.2. config show

显示默认配置模板。

```bash
cmtx config show
```

## 16. pack - 打包 Markdown 自洽 zip

将 Markdown 文件及其本地资产打包为自洽 `article.zip`（`index.md` + `.manifest.yaml` + `assets/`）。

```bash
cmtx pack <input> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--output` | `-o` | string | 输出 zip 路径（默认与输入同名） |
| `--strip-frontmatter` | | boolean | 移除 frontmatter（默认保留） |

```bash
cmtx pack ./article.md --output ./article.zip
```

## 17. unpack - 解包 zip 到目录

```bash
cmtx unpack <input> [options]
```

| 选项 | 类型 | 说明 |
|------|------|------|
| `--output-dir` | string | 解包目标目录 |
| `--overwrite` | boolean | 覆盖已存在文件 |

```bash
cmtx unpack ./article.zip --output-dir ./restored/
```

## 18. bundle - Bundle 打包与上传（OSS 中性目标）

```bash
cmtx bundle pack <input> [options]
cmtx bundle upload <input> [options]
```

`bundle pack` 与顶层 `pack` 同参数（输出 `article.zip` 含 manifest）。
`bundle upload` 上传 zip 到 OSS（默认 bucket `cc01cc-ew`），输出 locator key，用于粘贴到 EW Admin「导入 Bundle」页：

| 选项 | 类型 | 说明 |
|------|------|------|
| `--key` | string | 自定义 OSS key（默认自动生成 `bundles/...`） |
| `--region` | string | OSS region（默认 `oss-cn-hangzhou`） |
| `--bucket` | string | OSS bucket（默认 `cc01cc-ew`） |
| `--endpoint` | string | OSS 内网 endpoint（可选） |

凭证来自环境变量 `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET`（或 `ALIYUN_*` 同名变量）。

```bash
cmtx bundle pack ./article.md --output ./article.zip
cmtx bundle upload ./article.zip
```

## 19. file upload - 上传任意文件

```bash
cmtx file upload <filePath> [options]
```

| 选项 | 别名 | 类型 | 说明 |
|------|------|------|------|
| `--config` | `-c` | string | 配置文件路径 |
| `--provider` | | string | 云存储提供商 |
| `--region` | | string | 存储区域 |
| `--bucket` | | string | 存储桶名称 |
| `--prefix` | | string | 远程路径前缀 |
| `--verbose` | | boolean | 详细输出 |

```bash
cmtx file upload ./backup.tar.gz --prefix archives/
```
