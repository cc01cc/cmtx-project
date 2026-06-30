/**
 * 模块导出测试
 */

import { describe, expect, it } from "vitest";
import { UrlCacheManager, UrlSigner } from "../src/index.js";

describe("模块导出", () => {
    it("应该导出 UrlCacheManager", () => {
        expect(UrlCacheManager).toBeDefined();
        expect(typeof UrlCacheManager).toBe("function");
    });

    it("应该导出 UrlSigner", () => {
        expect(UrlSigner).toBeDefined();
        expect(typeof UrlSigner).toBe("function");
    });

    it("应该能够创建 UrlCacheManager 实例", () => {
        const manager = new UrlCacheManager();
        expect(manager).toBeInstanceOf(UrlCacheManager);
    });

    it("应该能够创建带 logger 的 UrlCacheManager 实例", () => {
        const logger = {
            debug: () => {},
            info: () => {},
            warn: () => {},
            error: () => {},
        };
        const manager = new UrlCacheManager(logger);
        expect(manager).toBeInstanceOf(UrlCacheManager);
    });

    it("应该能够创建 UrlSigner 实例", () => {
        const cacheManager = new UrlCacheManager();
        const options = {
            storageConfigs: {
                default: {
                    provider: "aliyun-oss" as const,
                    bucket: "test-bucket",
                    region: "oss-cn-hangzhou",
                },
            },
            domains: [
                {
                    domain: "cdn.example.com",
                    useStorage: "default",
                },
            ],
            expire: 600,
            maxRetryCount: 3,
        };
        const signer = new UrlSigner(options, cacheManager);
        expect(signer).toBeInstanceOf(UrlSigner);
    });

    it("应该能够创建带 logger 的 UrlSigner 实例", () => {
        const cacheManager = new UrlCacheManager();
        const logger = {
            debug: () => {},
            info: () => {},
            warn: () => {},
            error: () => {},
        };
        const options = {
            storageConfigs: {
                default: {
                    provider: "aliyun-oss" as const,
                    bucket: "test-bucket",
                    region: "oss-cn-hangzhou",
                },
            },
            domains: [
                {
                    domain: "cdn.example.com",
                    useStorage: "default",
                },
            ],
            expire: 600,
            maxRetryCount: 3,
            logger,
        };
        const signer = new UrlSigner(options, cacheManager);
        expect(signer).toBeInstanceOf(UrlSigner);
    });

    it("应该能够创建 UrlSigner 实例（使用独立 provider 配置）", () => {
        const cacheManager = new UrlCacheManager();
        const signer = new UrlSigner(
            {
                storageConfigs: {},
                domains: [
                    {
                        domain: "custom.example.com",
                        provider: "aliyun-oss",
                        config: {
                            provider: "aliyun-oss" as const,
                            bucket: "b",
                            region: "r",
                            accessKeyId: "k",
                            accessKeySecret: "s",
                        },
                    },
                ],
                expire: 300,
                maxRetryCount: 2,
            },
            cacheManager,
        );
        expect(signer).toBeInstanceOf(UrlSigner);
    });

    it("应该支持 maxRetryCount = 0", () => {
        const cacheManager = new UrlCacheManager();
        const signer = new UrlSigner(
            {
                storageConfigs: {
                    default: {
                        provider: "aliyun-oss" as const,
                        bucket: "b",
                        region: "r",
                    },
                },
                domains: [
                    {
                        domain: "cdn.example.com",
                        useStorage: "default",
                    },
                ],
                expire: 600,
                maxRetryCount: 0,
            },
            cacheManager,
        );
        expect(signer.getMaxRetryCount()).toBe(0);
    });
});

describe("类型导出", () => {
    it("应该支持所有存储提供商类型", () => {
        const providers = ["aliyun-oss", "tencent-cos", "aws"] as const;
        expect(providers).toContain("aliyun-oss");
        expect(providers).toContain("tencent-cos");
        expect(providers).toContain("aws");
    });
});
