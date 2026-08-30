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
 * CMTX 配置模块
 *
 * @module config
 * @description
 * 提供 CMTX 配置文件的加载、保存、验证和模板生成功能。
 */

// ==================== 配置加载器 ====================
export { ConfigLoader, loadConfigFromFile, loadConfigFromString } from "./loader.js";
// ==================== .env 自动加载 ====================
export { loadEnvForConfig, parseEnvFile } from "./dotenv.js";
// ==================== 配置模板 ====================
export { generateDefaultConfig } from "./template.js";
// ==================== 配置类型 ====================
export type {
    AIConfig,
    AIModelConfig,
    AIProvider,
    CmtxConfig,
    CmtxPresignedUrlConfig,
    CmtxPresignedUrlDomain,
    CmtxStorageConfig,
    PresetConfig,
    ReplaceConfig,
    ResolvedStorage,
    BatchConflictStrategy,
} from "./types.js";
// ==================== 预签名 URL 解析器 ====================
export {
    resolvePresignedUrlOptions,
    type PresignedUrlResolvedOptions,
} from "./presigned-resolver.js";
// ==================== 配置验证器 ====================
export { type ConfigValidationError, ValidationResult, validateConfig } from "./validator.js";
