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
 * CMTX 配置加载器
 *
 * @module config/loader
 * @description
 * 支持从 YAML 文件加载 CMTX 配置，支持环境变量模板注入。
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import * as yaml from "js-yaml";
import { consoleLogger } from "@cmtx/core";
import { substituteEnvVarsInObject } from "../utils/env-substitution.js";
import { loadEnvForConfig } from "./dotenv.js";
import type { AIConfig, CmtxConfig, CmtxStorageConfig, ResolvedStorage } from "./types.js";
import { DEFAULT_CONFIG } from "./types.js";
import type { CloudCredentials } from "@cmtx/storage";
import { createCredentials } from "@cmtx/storage";
import { createAdapter } from "@cmtx/storage/adapters/factory";

/**
 * 配置加载选项
 */
export interface LoaderOptions {
    /** 是否启用详细日志 */
    verbose?: boolean;
    /** 自定义环境变量解析器 */
    envResolver?: (name: string) => string | undefined;
    /**
     * 是否自动加载配置文件同目录/项目根的 .env（默认 true）。
     * 仅当未显式提供 envResolver 时生效；加载的 .env 值仅在 process.env 未设置时回退使用。
     */
    autoLoadEnv?: boolean;
}

/**
 * 验证敏感字段的环境变量使用
 */
function validateSensitiveField(
    storageId: string,
    key: string,
    value: string,
    resolver: (name: string) => string | undefined,
    sensitiveFields: string[],
): void {
    if (sensitiveFields.includes(key) && typeof value === "string") {
        if (!value.includes("${")) {
            consoleLogger.warn(`敏感字段建议使用环境变量：storages.${storageId}.config.${key}`);
            return;
        }
        const match = value.match(/\$\{([^}:-]+)(?::-[^}]*)?\}/);
        if (match) {
            const varName = match[1];
            if (resolver(varName) === undefined) {
                consoleLogger.warn(`环境变量未设置：${varName}，将解析为空串`);
            }
        }
    }
}

/**
 * 配置加载器类
 */
export class ConfigLoader {
    private readonly options: LoaderOptions;

    constructor(options: LoaderOptions = {}) {
        this.options = options;
    }

    /**
     * 从文件加载配置
     * @param configPath - 配置文件路径
     * @returns 解析后的配置
     */
    async loadFromFile(configPath: string): Promise<CmtxConfig> {
        const absolutePath = this.resolvePath(configPath);
        const content = await readFile(absolutePath, "utf-8");

        // 未显式提供 envResolver 且启用自动加载时，从配置文件周边发现 .env 并注入；
        // 用局部变量承载，不污染实例 options（同一 loader 复用不串 resolver）。
        const envResolver =
            this.options.envResolver === undefined && this.options.autoLoadEnv !== false
                ? loadEnvForConfig(absolutePath)
                : (this.options.envResolver ?? ((name: string) => process.env[name]));

        const rawConfig = yaml.load(content) as Record<string, unknown>;
        const config = this.parseConfigWithResolver(rawConfig, envResolver);
        // 在解析后替换环境变量，使用本次解析器或默认 process.env
        return substituteEnvVarsInObject(config, envResolver);
    }

    /**
     * 从字符串加载配置
     * @param content - YAML 内容
     * @returns 解析后的配置
     */
    loadFromString(content: string): CmtxConfig {
        const rawConfig = yaml.load(content) as Record<string, unknown>;
        const config = this.parseConfig(rawConfig);
        // 在解析后替换环境变量，使用自定义解析器或默认 process.env
        return substituteEnvVarsInObject(config, this.options.envResolver);
    }

    /**
     * 保存配置到文件
     * @param configPath - 配置文件路径
     * @param config - 配置对象
     */
    async saveToFile(configPath: string, config: CmtxConfig): Promise<void> {
        const absolutePath = this.resolvePath(configPath);

        // Ensure directory exists
        const dir = dirname(absolutePath);
        if (!existsSync(dir)) {
            await mkdir(dir, { recursive: true });
        }

        const content = yaml.dump(config, {
            indent: 2,
            lineWidth: 120,
            noRefs: true,
            sortKeys: false,
        });

        await writeFile(absolutePath, content, "utf-8");
    }

    /**
     * 解析配置
     * @param raw - 原始配置对象
     * @returns 解析后的配置
     */
    private parseConfig(raw: Record<string, unknown>): CmtxConfig {
        return this.parseConfigWithResolver(
            raw,
            this.options.envResolver || ((name) => process.env[name]),
        );
    }

    /**
     * 用指定环境变量解析器解析配置（供 loadFromFile 传入本次 .env 解析器）
     */
    private parseConfigWithResolver(
        raw: Record<string, unknown>,
        resolver: (name: string) => string | undefined,
    ): CmtxConfig {
        // 验证 version
        if (!raw.version || typeof raw.version !== "string") {
            throw new Error("配置缺少 version 字段");
        }

        const config: CmtxConfig = {
            version: raw.version as string,
        };

        // 解析 storages（可选）
        if (raw.storages) {
            config.storages = this.parseStorages(raw.storages as Record<string, unknown>, resolver);
        }

        // 解析 presignedUrls（可选）
        if (raw.presignedUrls) {
            config.presignedUrls = this.parsePresignedUrls(
                raw.presignedUrls as Record<string, unknown>,
            );
        }

        // 解析 rules（可选）
        if (raw.rules) {
            config.rules = raw.rules as Record<string, Record<string, unknown>>;
        }

        // 解析 presets（可选）
        // PresetConfig 可以是 string[] 或 PresetConfigFull
        if (raw.presets) {
            config.presets = raw.presets as Record<
                string,
                | string[]
                | {
                      id: string;
                      name: string;
                      description?: string;
                      steps: Array<{
                          id: string;
                          enabled?: boolean;
                          config?: Record<string, unknown>;
                      }>;
                  }
            >;
        }

        // 解析 ai（可选）
        if (raw.ai && typeof raw.ai === "object") {
            config.ai = raw.ai as AIConfig;
        }

        return config;
    }

    /**
     * 解析存储池配置
     */
    private parseStorages(
        raw: Record<string, unknown>,
        resolver?: (name: string) => string | undefined,
    ): Record<string, CmtxStorageConfig> {
        const storages: Record<string, CmtxStorageConfig> = {};

        // 敏感字段列表，这些字段必须使用环境变量
        const sensitiveFields = [
            "accessKeyId",
            "accessKeySecret",
            "secretKey",
            "secretId",
            "password",
            "token",
        ];

        // 获取环境变量解析器（调用方传入优先，否则回退 process.env）
        const effectiveResolver = resolver || ((name: string) => process.env[name]);

        for (const [storageId, storage] of Object.entries(raw)) {
            if (!storage || typeof storage !== "object") {
                throw new Error(`storages.${storageId} 必须是对象类型`);
            }

            const storageObj = storage as Record<string, unknown>;

            if (!storageObj.adapter || typeof storageObj.adapter !== "string") {
                throw new Error(`storages.${storageId}.adapter 是必需的字符串字段`);
            }

            if (!storageObj.config || typeof storageObj.config !== "object") {
                throw new Error(`storages.${storageId}.config 是必需的对象字段`);
            }

            const configObj = storageObj.config as Record<string, string>;

            // 验证敏感字段是否使用环境变量
            for (const [key, value] of Object.entries(configObj)) {
                validateSensitiveField(storageId, key, value, effectiveResolver, sensitiveFields);
            }

            storages[storageId] = {
                adapter: storageObj.adapter as string,
                config: configObj,
            };
        }

        return storages;
    }

    /**
     * 解析预签名 URL 配置
     */
    private parsePresignedUrls(raw: Record<string, unknown>): Record<string, unknown> {
        const config: Record<string, unknown> = {};

        if (raw.expire !== undefined) {
            config.expire = raw.expire;
        }

        if (raw.maxRetryCount !== undefined) {
            config.maxRetryCount = raw.maxRetryCount;
        }

        if (raw.imageFormat !== undefined) {
            config.imageFormat = raw.imageFormat;
        }

        if (raw.domains && Array.isArray(raw.domains)) {
            const domains: Record<string, unknown>[] = [];
            for (const [index, entry] of (raw.domains as Record<string, unknown>[]).entries()) {
                if (!entry || typeof entry !== "object") {
                    throw new Error(`presignedUrls.domains[${index}] 必须是对象类型`);
                }
                if (typeof entry.domain !== "string") {
                    throw new Error(`presignedUrls.domains[${index}].domain 是必需的字符串字段`);
                }
                if (typeof entry.useStorage !== "string") {
                    throw new Error(
                        `presignedUrls.domains[${index}].useStorage 是必需的字符串字段`,
                    );
                }
                domains.push(entry);
            }
            config.domains = domains;
        }

        return config;
    }

    /**
     * 解析路径
     */
    private resolvePath(configPath: string): string {
        if (configPath.startsWith("/") || configPath.includes(":\\")) {
            return configPath;
        }
        return join(process.cwd(), configPath);
    }

    /**
     * 查找默认配置文件路径
     * 在当前目录及其父目录中查找 cmtx.config.yaml 或 .cmtx/config.yaml
     * @returns 默认配置文件路径，如果未找到则返回 undefined
     */
    async findDefaultConfig(): Promise<string | undefined> {
        let currentDir = process.cwd();

        // 向上遍历目录树，最多 10 层
        for (let i = 0; i < 10; i++) {
            // 检查当前目录
            const configPath1 = join(currentDir, "cmtx.config.yaml");
            if (existsSync(configPath1)) {
                return configPath1;
            }

            const configPath2 = join(currentDir, ".cmtx", "config.yaml");
            if (existsSync(configPath2)) {
                return configPath2;
            }

            // 移动到父目录
            const parentDir = dirname(currentDir);
            if (parentDir === currentDir) {
                // 已到达根目录
                break;
            }
            currentDir = parentDir;
        }

        return undefined;
    }

    /**
     * 解析存储配置并创建适配器
     *
     * 根据 storageId 查找 storages 配置，创建凭证和适配器，
     * 并从 rules["upload-images"] 读取 prefix / namingTemplate / conflictStrategy。
     *
     * @param cmtxConfig - 已加载的 CMTX 配置
     * @param storageId - 存储池 ID（对应 storages 中的 key）
     * @returns 解析后的存储信息，包含适配器实例
     * @throws 当 storageId 不存在时抛出错误，列出可用 storages
     */
    async resolveStorageAdapter(
        cmtxConfig: CmtxConfig,
        storageId: string,
    ): Promise<ResolvedStorage> {
        const storages = cmtxConfig.storages || {};
        const selectedStorage = storages[storageId];

        if (!selectedStorage) {
            throw new Error(
                `Storage "${storageId}" not found in configuration. ` +
                    `Configured storages: ${Object.keys(storages).join(", ") || "(none)"}. ` +
                    `Check your cmtx.config.yaml.`,
            );
        }

        const provider = (selectedStorage.provider ||
            selectedStorage.adapter) as CloudCredentials["provider"];

        const credentials = createCredentials(provider, selectedStorage.config || {});

        const adapter = await createAdapter(credentials);

        const uploadRule = cmtxConfig.rules?.["upload-images"] ?? {};

        return {
            storageId,
            adapter,
            credentials,
            config: selectedStorage,
            prefix: (uploadRule.prefix as string) || "",
            namingTemplate: (uploadRule.namingTemplate as string) || defaultNamingTemplate(),
            conflictStrategy: resolveUploadConflictStrategy(
                uploadRule.conflictStrategy as string | undefined,
            ),
        };
    }
}

function defaultNamingTemplate(): string {
    return "{name}_{hash}{ext}";
}

function resolveUploadConflictStrategy(
    value?: string,
): { type: "skip-all" } | { type: "replace-all" } | undefined {
    if (!value || value === "skip") return { type: "skip-all" };
    if (value === "overwrite") return { type: "replace-all" };
    return { type: "skip-all" };
}

/**
 * 从文件加载配置（便捷函数）
 * @param configPath - 配置文件路径
 * @param options - 加载选项
 * @returns 解析后的配置
 */
export async function loadConfigFromFile(
    configPath: string,
    options?: LoaderOptions,
): Promise<CmtxConfig> {
    // loadFromFile 内部已用本次解析器做过单次替换，不再二遍（避免已解析值被 process.env 再解释）
    const loader = new ConfigLoader(options);
    return loader.loadFromFile(configPath);
}

/**
 * 从字符串加载配置（便捷函数）
 * @param content - YAML 内容
 * @param options - 加载选项
 * @returns 解析后的配置
 */
export function loadConfigFromString(content: string, options?: LoaderOptions): CmtxConfig {
    const loader = new ConfigLoader(options);
    const config = loader.loadFromString(content);
    return substituteEnvVarsInObject(config);
}

/**
 * 保存配置到文件（便捷函数）
 * @param configPath - 配置文件路径
 * @param config - 配置对象
 */
export async function saveConfigToFile(configPath: string, config: CmtxConfig): Promise<void> {
    const loader = new ConfigLoader();
    await loader.saveToFile(configPath, config);
}

/**
 * 确保配置文件存在，不存在则创建默认配置
 * @param configPath - 配置文件路径
 * @returns 配置对象
 */
export async function ensureConfig(configPath: string): Promise<CmtxConfig> {
    if (existsSync(configPath)) {
        return loadConfigFromFile(configPath);
    }

    // Create default config
    await saveConfigToFile(configPath, DEFAULT_CONFIG);
    return DEFAULT_CONFIG;
}

/**
 * 获取配置目录路径
 * @param baseDir - 基础目录
 * @param configDir - 配置目录名（可选，默认 .cmtx）
 * @returns 配置目录路径
 */
export function getConfigDirPath(baseDir: string, configDir: string = ".cmtx"): string {
    if (isAbsolute(configDir)) {
        return configDir;
    }
    return join(baseDir, configDir);
}

/**
 * 获取配置文件路径
 * @param baseDir - 基础目录
 * @param configDir - 配置目录名（可选，默认 .cmtx）
 * @returns 配置文件路径
 */
export function getConfigFilePath(baseDir: string, configDir?: string): string {
    return join(getConfigDirPath(baseDir, configDir), "config.yaml");
}

/**
 * 创建配置加载器实例（工厂函数）
 * @param options - 加载选项
 * @returns ConfigLoader 实例
 */
export function createConfigLoader(options?: LoaderOptions): ConfigLoader {
    return new ConfigLoader(options);
}
