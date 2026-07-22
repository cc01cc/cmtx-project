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
 * 配置构建器
 *
 * @module config/builder
 * @description
 * 提供统一的配置构建器，支持上传和传输配置。
 *
 * @remarks
 * 这个模块重新导出 upload 和 transfer 的配置构建器，
 * 方便用户从统一入口导入。
 */

export { TransferConfigBuilder } from "../transfer/types.js";
export { ConfigBuilder } from "../upload/types.js";
// 环境变量替换
export { substituteEnvVars, substituteEnvVarsInObject } from "../utils/env-substitution.js";
// 配置加载与验证
export {
    ConfigLoader,
    ensureConfig,
    getConfigDirPath,
    getConfigFilePath,
    type LoaderOptions,
    loadConfigFromFile,
    loadConfigFromString,
    saveConfigToFile,
} from "./loader.js";
// 配置模板
export { DEFAULT_CONFIG_TEMPLATE, generateDefaultConfig } from "./template.js";
// 配置类型
export type {
    BatchConflictStrategy,
    CmtxConfig,
    CmtxPresignedUrlConfig,
    CmtxPresignedUrlDomain,
    CmtxStorageConfig,
    PresetConfig,
    PresetConfigFull,
    ResolvedStorage,
    RuleStepConfig,
} from "./types.js";
export type { ConfigValidationError } from "./validator.js";
export { ValidationResult, validateConfig } from "./validator.js";
// 预签名 URL 解析器
export {
    resolvePresignedUrlOptions,
    type PresignedUrlResolvedOptions,
} from "./presigned-resolver.js";
