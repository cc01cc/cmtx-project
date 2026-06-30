// Copyright 2026 cc01cc (zeo)
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

/**
 * @cmtx/asset/pack — Markdown + 资产打包/解包
 *
 * @module @cmtx/asset/pack
 */

/** .manifest.yaml 中的单个资产条目 */
export interface ManifestEntry {
    /** zip 内相对路径 */
    path: string;
    /** 原始 MD 中的引用路径 */
    originalPath: string;
    /** "sha256:..." 格式完整哈希 */
    hash: string;
    /** 字节数 */
    size: number;
    /** MIME type */
    mime: string;
}

/** .manifest.yaml 结构 */
export interface Manifest {
    /** 版本号，如 "v1" */
    version: string;
    /** 主文档 zip 内路径 */
    main: string;
    /** ISO 8601 创建时间 */
    createdAt: string;
    /** 资产列表 */
    assets: ManifestEntry[];
}

/** pack() 选项 */
export interface PackOptions {
    /** 输出 zip 路径，默认 `<basename>.zip` */
    outputPath?: string;
    /** 打包后的 MD 中是否保留 YAML frontmatter，默认 true */
    keepFrontmatter?: boolean;
    /** 自定义跳过规则（额外跳过某些引用） */
    skipFilter?: (refPath: string) => boolean;
}

/** pack() 结果 */
export interface PackResult {
    /** 生成的 zip 路径 */
    zipPath: string;
    /** 生成的 manifest */
    manifest: Manifest;
    /** 打包的资产数量 */
    assetCount: number;
    /** zip 总大小（字节） */
    totalSize: number;
}

/** unpack() 选项 */
export interface UnpackOptions {
    /** 解包目标目录，默认当前目录 */
    outputDir?: string;
    /** 是否覆盖已存在的文件，默认 false */
    overwrite?: boolean;
}

/** unpack() 结果 */
export interface UnpackResult {
    /** 主文档绝对路径 */
    mainPath: string;
    /** 解析后的 manifest */
    manifest: Manifest;
    /** 解包的资产绝对路径列表 */
    assetPaths: string[];
}
