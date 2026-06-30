import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generateSlug } from "../../src/slug/generator.js";

interface ProviderTestConfig {
    enabled: boolean;
    apiKey: string;
    model: string;
    baseURL: string;
}

interface TestConfig {
    deepseek: ProviderTestConfig;
    alibaba: ProviderTestConfig;
}

const CONFIG_PATH = join(__dirname, "../../../../tests/integration/config.jsonc");

const AI_PROVIDER_ENV = {
    deepseek: {
        apiKey: "TEST_CMTX_DEEPSEEK_API_KEY",
        model: "TEST_CMTX_DEEPSEEK_MODEL",
        baseURL: "TEST_CMTX_DEEPSEEK_BASE_URL",
    },
    alibaba: {
        apiKey: "TEST_CMTX_ALIBABA_API_KEY",
        model: "TEST_CMTX_ALIBABA_MODEL",
        baseURL: "TEST_CMTX_ALIBABA_BASE_URL",
    },
} as const;

function stripJsoncComments(raw: string): string {
    return raw.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

interface AIProviderEnvDef {
    apiKey: string;
    model: string;
    baseURL: string;
}

function collectAIProvider(
    def: AIProviderEnvDef,
    label: string,
): { config: ProviderTestConfig | null; errors: string[] } {
    const apiKey = process.env[def.apiKey];
    const model = process.env[def.model];
    const baseURL = process.env[def.baseURL];
    const missing: string[] = [];

    if (!apiKey) missing.push(def.apiKey);
    if (!model) missing.push(def.model);

    if (missing.length === 2) {
        return { config: null, errors: [] };
    }
    if (missing.length > 0) {
        return {
            config: null,
            errors: [`${label} 环境变量配置不完整，缺少：${missing.join(", ")}`],
        };
    }

    return {
        config: { enabled: true, apiKey: apiKey!, model: model!, baseURL: baseURL ?? "" },
        errors: [],
    };
}

function loadTestConfig(): TestConfig | null {
    const errors: string[] = [];

    const deepseek = collectAIProvider(AI_PROVIDER_ENV.deepseek, "DeepSeek");
    errors.push(...deepseek.errors);

    const alibaba = collectAIProvider(AI_PROVIDER_ENV.alibaba, "Alibaba/Qwen");
    errors.push(...alibaba.errors);

    if (errors.length > 0) {
        throw new Error(
            `AI 集成测试环境变量配置有误：\n  ${errors.join("\n  ")}\n\n` +
                `设置方式：\n` +
                `  1. 在项目根目录创建 .env 文件，写入变量后执行：export $(cat .env | xargs)\n` +
                `  2. 或直接 export 每个变量：export TEST_CMTX_DEEPSEEK_API_KEY=...\n` +
                `  3. devcontainer 用户：在 .devcontainer/.env 中配置（docker-compose 自动注入）`,
        );
    }

    if (deepseek.config || alibaba.config) {
        return {
            deepseek: deepseek.config ?? { enabled: false, apiKey: "", model: "", baseURL: "" },
            alibaba: alibaba.config ?? { enabled: false, apiKey: "", model: "", baseURL: "" },
        };
    }

    if (!existsSync(CONFIG_PATH)) return null;

    const content = readFileSync(CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(stripJsoncComments(content));
    return parsed.ai as TestConfig;
}

const testConfig = loadTestConfig();

const deepseekEnabled = testConfig?.deepseek?.enabled === true && !!testConfig.deepseek.apiKey;
const alibabaEnabled = testConfig?.alibaba?.enabled === true && !!testConfig.alibaba.apiKey;

describe.skipIf(!deepseekEnabled)("generateSlug with DeepSeek", () => {
    it("generates a slug from a Chinese title", async () => {
        const slug = await generateSlug(
            {
                provider: "deepseek",
                model: testConfig!.deepseek.model,
                apiKey: testConfig!.deepseek.apiKey,
                baseURL: testConfig!.deepseek.baseURL,
            },
            "OpenClaw 安装避坑不完全指南",
            undefined,
            { temperature: 0.3, maxTokens: 300 },
        );

        expect(slug).toBeTruthy();
        expect(slug).toMatch(/^[a-z0-9-]+$/);
        expect(slug.length).toBeGreaterThanOrEqual(5);
    }, 30000);

    it("generates a slug from an English title", async () => {
        const slug = await generateSlug(
            {
                provider: "deepseek",
                model: testConfig!.deepseek.model,
                apiKey: testConfig!.deepseek.apiKey,
                baseURL: testConfig!.deepseek.baseURL,
            },
            "Getting Started with TypeScript 5.0",
            undefined,
            { temperature: 0.3, maxTokens: 200 },
        );

        expect(slug).toBeTruthy();
        expect(slug).toMatch(/^[a-z0-9-]+$/);
    }, 30000);
});

describe.skipIf(!alibabaEnabled)("generateSlug with Alibaba/Qwen", () => {
    it("generates a slug from a Chinese title", async () => {
        try {
            const slug = await generateSlug(
                {
                    provider: "alibaba",
                    model: testConfig!.alibaba.model,
                    apiKey: testConfig!.alibaba.apiKey,
                    baseURL: testConfig!.alibaba.baseURL,
                },
                "OpenClaw 安装避坑不完全指南",
                undefined,
                { temperature: 0.3, maxTokens: 300 },
            );

            expect(slug).toBeTruthy();
            expect(slug).toMatch(/^[a-z0-9-]+$/);
        } catch (error: unknown) {
            const err = error as {
                statusCode?: number;
                responseBody?: string;
                data?: unknown;
                message?: string;
                url?: string;
            };
            console.error("[ERROR] Alibaba API call failed:");
            console.error(`  message:   ${err.message ?? "unknown"}`);
            console.error(`  url:       ${err.url ?? "N/A"}`);
            console.error(`  statusCode: ${err.statusCode ?? "N/A"}`);
            console.error(`  responseBody: ${err.responseBody ?? "N/A"}`);
            console.error(`  data:      ${JSON.stringify(err.data)}`);
            throw error;
        }
    }, 30000);
});
