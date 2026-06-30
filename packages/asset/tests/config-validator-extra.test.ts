import { describe, expect, it } from "vitest";
import type { CmtxConfig } from "../src/config/types.js";
import { ValidationResult, validateConfig } from "../src/config/validator.js";

function makeBaseConfig(overrides?: Partial<CmtxConfig>): CmtxConfig {
    return {
        version: "1.0.0",
        storages: {
            default: {
                adapter: "aliyun-oss",
                config: {
                    accessKeyId: "${KEY}",
                    accessKeySecret: "${SECRET}",
                    bucket: "test-bucket",
                    region: "oss-cn-hangzhou",
                },
            },
        },
        ...overrides,
    };
}

describe("ConfigValidator additional paths", () => {
    describe("transfer validation", () => {
        it("should error when transfer.deleteSource is not boolean", () => {
            const config = makeBaseConfig({
                rules: {
                    "transfer-images": {
                        deleteSource: "yes" as unknown as boolean,
                    },
                },
            });
            const { errors } = validateConfig(config);
            expect(
                errors.filter((e) => e.path === "rules.transfer-images.deleteSource").length,
            ).toBeGreaterThan(0);
        });

        it("should error when transfer.overwrite is not boolean", () => {
            const config = makeBaseConfig({
                rules: {
                    "transfer-images": {
                        overwrite: "yes" as unknown as boolean,
                    },
                },
            });
            const { errors } = validateConfig(config);
            expect(
                errors.filter((e) => e.path === "rules.transfer-images.overwrite").length,
            ).toBeGreaterThan(0);
        });

        it("should pass valid transfer options", () => {
            const config = makeBaseConfig({
                rules: {
                    "transfer-images": {
                        concurrency: 5,
                        maxConcurrentDownloads: 3,
                        deleteSource: false,
                        overwrite: true,
                    },
                },
            });
            const { errors } = validateConfig(config);
            const transferErrors = errors.filter(
                (e) => e.path.startsWith("rules.transfer-images") && e.severity === "error",
            );
            expect(transferErrors.length).toBe(0);
        });
    });

    describe("delete validation", () => {
        it("should error when delete.removeFromMarkdown is not boolean", () => {
            const config = makeBaseConfig({
                rules: {
                    "delete-image": {
                        removeFromMarkdown: "yes" as unknown as boolean,
                    },
                },
            });
            const { errors } = validateConfig(config);
            expect(
                errors.filter((e) => e.path === "rules.delete-image.removeFromMarkdown").length,
            ).toBeGreaterThan(0);
        });

        it("should error when delete.force is not boolean", () => {
            const config = makeBaseConfig({
                rules: {
                    "delete-image": {
                        force: 1 as unknown as boolean,
                    },
                },
            });
            const { errors } = validateConfig(config);
            expect(
                errors.filter((e) => e.path === "rules.delete-image.force").length,
            ).toBeGreaterThan(0);
        });
    });

    describe("cleanup validation", () => {
        it("should error when cleanup.force is not boolean", () => {
            const config = makeBaseConfig({
                rules: {
                    "cleanup-images": {
                        force: "yes" as unknown as boolean,
                    },
                },
            });
            const { errors } = validateConfig(config);
            expect(
                errors.filter((e) => e.path === "rules.cleanup-images.force").length,
            ).toBeGreaterThan(0);
        });
    });

    describe("download validation", () => {
        it("should pass valid download concurrency", () => {
            const config = makeBaseConfig({
                rules: {
                    "download-images": {
                        concurrency: 3,
                        overwrite: true,
                    },
                },
            });
            const { errors } = validateConfig(config);
            const downloadErrors = errors.filter(
                (e) => e.path.startsWith("rules.download-images") && e.severity === "error",
            );
            expect(downloadErrors.length).toBe(0);
        });
    });

    describe("ValidationResult class", () => {
        it("hasErrors should return false for no errors", () => {
            const result = new ValidationResult([]);
            expect(result.hasErrors()).toBe(false);
        });

        it("hasErrors should return true for errors", () => {
            const result = new ValidationResult([
                { path: "version", message: "required", severity: "error" },
            ]);
            expect(result.hasErrors()).toBe(true);
        });

        it("hasFatal should return true for error severity", () => {
            const result = new ValidationResult([
                { path: "version", message: "required", severity: "error" },
            ]);
            expect(result.hasFatal()).toBe(true);
        });

        it("hasFatal should return false for only warnings", () => {
            const result = new ValidationResult([
                { path: "test", message: "warn", severity: "warning" },
            ]);
            expect(result.hasFatal()).toBe(false);
        });

        it("format should return formatted string", () => {
            const result = new ValidationResult([
                { path: "version", message: "required", severity: "error" },
                { path: "storages", message: "missing", severity: "warning" },
            ]);
            const formatted = result.format();
            expect(formatted).toContain("1 errors");
            expect(formatted).toContain("1 warnings");
            expect(formatted).toContain("[ERROR]");
            expect(formatted).toContain("[WARNING]");
        });
    });
});
