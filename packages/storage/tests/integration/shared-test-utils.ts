/**
 * 集成测试共享工具函数
 *
 * @module @cmtx/storage/tests/integration/shared-test-utils
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import OSS from "ali-oss";
import COS from "cos-nodejs-sdk-v5";
import { AliyunOSSAdapter } from "../../src/adapters/ali-oss.js";
import type { CosClient } from "../../src/adapters/cos-types.js";
import { TencentCOSAdapter } from "../../src/adapters/tencent-cos.js";
import type { StorageAdapter } from "../../src/types.js";

export interface AliyunTestConfig {
    enabled: boolean;
    region: string;
    accessKeyId: string;
    accessKeySecret: string;
    bucket: string;
    testPrefix: string;
}

export interface TencentTestConfig {
    enabled: boolean;
    secretId: string;
    secretKey: string;
    region: string;
    bucket: string;
    testPrefix: string;
}

export interface TestConfig {
    aliyun: AliyunTestConfig;
    tencent: TencentTestConfig;
}

const CONFIG_PATH = join(__dirname, "../../../../tests/integration/config.jsonc");

const ALIYUN_REQUIRED_ENV = [
    "TEST_CMTX_ALIYUN_ACCESS_KEY_ID",
    "TEST_CMTX_ALIYUN_ACCESS_KEY_SECRET",
    "TEST_CMTX_ALIYUN_BUCKET",
] as const;

const TENCENT_REQUIRED_ENV = [
    "TEST_CMTX_TENCENT_SECRET_ID",
    "TEST_CMTX_TENCENT_SECRET_KEY",
    "TEST_CMTX_TENCENT_BUCKET",
] as const;

function stripJsoncComments(raw: string): string {
    return raw.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

type EnvResult = { ok: true; values: Record<string, string> } | { ok: false; missing: string[] };

function collectEnv(keys: readonly string[]): EnvResult {
    const values: Record<string, string> = {};
    const missing: string[] = [];

    for (const key of keys) {
        const val = process.env[key];
        if (val && val.length > 0) {
            values[key] = val;
        } else {
            missing.push(key);
        }
    }

    if (missing.length === keys.length) return { ok: false, missing: [] };
    if (missing.length > 0) return { ok: false, missing };
    return { ok: true, values };
}

function collectStorageConfig(): { config: TestConfig | null; errors: string[] } {
    const errors: string[] = [];
    const testPrefix = process.env.TEST_CMTX_PREFIX || "integration-test/";

    const aliyunEnv = collectEnv(ALIYUN_REQUIRED_ENV);
    if (aliyunEnv.ok === false && aliyunEnv.missing.length > 0) {
        errors.push(`阿里云 OSS 环境变量配置不完整，缺少：${aliyunEnv.missing.join(", ")}`);
    }

    const tencentEnv = collectEnv(TENCENT_REQUIRED_ENV);
    if (tencentEnv.ok === false && tencentEnv.missing.length > 0) {
        errors.push(`腾讯云 COS 环境变量配置不完整，缺少：${tencentEnv.missing.join(", ")}`);
    }

    if (errors.length > 0) return { config: null, errors };

    const aliyunEnabled = aliyunEnv.ok;
    const tencentEnabled = tencentEnv.ok;

    if (!aliyunEnabled && !tencentEnabled) return { config: null, errors: [] };

    const config: TestConfig = {
        aliyun: {
            enabled: aliyunEnabled,
            accessKeyId: aliyunEnabled ? aliyunEnv.values.TEST_CMTX_ALIYUN_ACCESS_KEY_ID : "",
            accessKeySecret: aliyunEnabled
                ? aliyunEnv.values.TEST_CMTX_ALIYUN_ACCESS_KEY_SECRET
                : "",
            region: process.env.TEST_CMTX_ALIYUN_REGION || "oss-cn-hangzhou",
            bucket: aliyunEnabled ? aliyunEnv.values.TEST_CMTX_ALIYUN_BUCKET : "",
            testPrefix,
        },
        tencent: {
            enabled: tencentEnabled,
            secretId: tencentEnabled ? tencentEnv.values.TEST_CMTX_TENCENT_SECRET_ID : "",
            secretKey: tencentEnabled ? tencentEnv.values.TEST_CMTX_TENCENT_SECRET_KEY : "",
            region: process.env.TEST_CMTX_TENCENT_REGION || "ap-guangzhou",
            bucket: tencentEnabled ? tencentEnv.values.TEST_CMTX_TENCENT_BUCKET : "",
            testPrefix,
        },
    };

    return { config, errors: [] };
}

export function loadTestConfig(): TestConfig {
    const { config: envConfig, errors } = collectStorageConfig();
    if (envConfig) return envConfig;

    if (errors.length > 0) {
        throw new Error(
            `集成测试环境变量配置有误：\n  ${errors.join("\n  ")}\n\n` +
                `设置方式：\n` +
                `  1. 在项目根目录创建 .env 文件，写入变量后执行：export $(cat .env | xargs)\n` +
                `  2. 或直接 export 每个变量：export TEST_CMTX_ALIYUN_ACCESS_KEY_ID=...\n` +
                `  3. devcontainer 用户：在 .devcontainer/.env 中配置（docker-compose 自动注入）`,
        );
    }

    if (!existsSync(CONFIG_PATH)) {
        throw new Error(
            `Test config not found: ${CONFIG_PATH}\n` +
                `Set environment variables (TEST_CMTX_ALIYUN_ACCESS_KEY_ID, etc.) ` +
                `or copy tests/integration/config.example.jsonc to config.jsonc and fill in credentials.`,
        );
    }

    const configContent = readFileSync(CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(stripJsoncComments(configContent));
    const config: TestConfig = parsed.storage;

    validateConfig(config);

    return config;
}

/**
 * 验证阿里云配置
 */
function validateAliyunConfig(config: AliyunTestConfig): void {
    if (!config.accessKeyId || !config.accessKeySecret) {
        throw new Error("Aliyun OSS config missing accessKeyId or accessKeySecret");
    }
    if (!config.bucket) {
        throw new Error("Aliyun OSS config missing bucket");
    }
    if (!config.region) {
        throw new Error("Aliyun OSS config missing region");
    }
}

/**
 * 验证腾讯云配置
 */
function validateTencentConfig(config: TencentTestConfig): void {
    if (!config.secretId || !config.secretKey) {
        throw new Error("Tencent COS config missing secretId or secretKey");
    }
    if (!config.bucket) {
        throw new Error("Tencent COS config missing bucket");
    }
    if (!config.region) {
        throw new Error("Tencent COS config missing region");
    }
}

/**
 * 验证测试配置
 */
function validateConfig(config: TestConfig): void {
    if (config.aliyun.enabled) {
        validateAliyunConfig(config.aliyun);
    }

    if (config.tencent.enabled) {
        validateTencentConfig(config.tencent);
    }
}

export function createOSSAdapter(config: AliyunTestConfig): AliyunOSSAdapter {
    const client = new OSS({
        region: config.region,
        accessKeyId: config.accessKeyId,
        accessKeySecret: config.accessKeySecret,
        bucket: config.bucket,
    });

    return new AliyunOSSAdapter(client);
}

export function createCOSAdapter(config: TencentTestConfig): TencentCOSAdapter {
    const client = new COS({
        SecretId: config.secretId,
        SecretKey: config.secretKey,
    });

    return new TencentCOSAdapter(client as unknown as CosClient, {
        bucket: config.bucket,
        region: config.region,
    });
}

export function generateTestPath(basePrefix: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).slice(2, 8);
    return `${basePrefix}${timestamp}-${random}/`;
}

export function createTempDir(): string {
    const tempDir = join(
        tmpdir(),
        `storage-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    mkdirSync(tempDir, { recursive: true });
    return tempDir;
}

export function cleanupTempDir(tempDir: string): void {
    try {
        if (existsSync(tempDir)) {
            rmSync(tempDir, { recursive: true, force: true });
        }
    } catch {
        // Ignore cleanup errors
    }
}

export async function cleanupTestFiles(adapter: StorageAdapter, testPath: string): Promise<void> {
    if (!adapter.delete) {
        return;
    }

    try {
        // 删除所有测试上传的文件
        const testFiles = [
            // upload 测试
            "sample-text.txt",
            "sample-image.png",
            "sample-binary.bin",
            // uploadBuffer 测试
            "uploaded-buffer.txt",
            "buffer-with-type.txt",
            "buffer-with-meta.txt",
            // getSignedUrl 测试
            "presigned-test.txt",
            "presigned-expiry.txt",
            "presigned-inline.txt",
            "presigned-attachment.txt",
            // downloadToFile 测试
            "download-test.txt",
            "download-binary.bin",
            // getObjectMeta 测试
            "meta-test.txt",
            "meta-image.png",
            // exists 测试
            "exists-test.txt",
            "non-existing-file.txt",
            // delete 测试
            "delete-test.txt",
            // full workflow 测试
            "workflow-test.txt",
        ];

        for (const file of testFiles) {
            const fullPath = `${testPath}${file}`;
            try {
                if (adapter.exists && (await adapter.exists(fullPath))) {
                    await adapter.delete(fullPath);
                    console.log(`[OK] Cleaned up: ${fullPath}`);
                }
            } catch {
                // Ignore individual file deletion errors
            }
        }
    } catch {
        // Ignore cleanup errors
    }
}

export function getFixturePath(filename: string): string {
    return join(__dirname, "fixtures", filename);
}

export function readFixture(filename: string): Buffer {
    const path = getFixturePath(filename);
    return readFileSync(path);
}

export async function fetchUrl(url: string): Promise<{ status: number; data: Buffer }> {
    const response = await fetch(url);
    const data = Buffer.from(await response.arrayBuffer());
    return {
        status: response.status,
        data,
    };
}

export async function downloadAndCompare(
    adapter: StorageAdapter,
    remotePath: string,
    expectedContent: Buffer,
): Promise<boolean> {
    if (!adapter.downloadToFile) {
        throw new Error("Adapter does not support downloadToFile");
    }

    const tempDir = createTempDir();
    const localPath = join(tempDir, "downloaded-file");

    try {
        await adapter.downloadToFile(remotePath, localPath);
        const downloadedContent = readFileSync(localPath);
        return downloadedContent.equals(expectedContent);
    } finally {
        cleanupTempDir(tempDir);
    }
}

export function createTestBuffer(content: string): Buffer {
    return Buffer.from(content);
}

export function writeTestFile(content: Buffer, filename: string): string {
    const tempDir = createTempDir();
    const filePath = join(tempDir, filename);
    writeFileSync(filePath, content);
    return filePath;
}
