import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig, mergeWithEnv } from "../../src/utils/config-loader.js";

describe("config-loader", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-config-"));
    });

    afterEach(async () => {
        await rm(testDir, { recursive: true, force: true });
    });

    describe("mergeWithEnv", () => {
        const OLD_ENV = process.env;

        beforeEach(() => {
            process.env = { ...OLD_ENV };
            delete process.env.CMTX_PROJECT_ROOT;
            delete process.env.CMTX_OSS_BUCKET;
            delete process.env.CMTX_DEFAULT_ADAPTER;
        });

        afterEach(() => {
            process.env = OLD_ENV;
        });

        it("should return config unchanged when no env vars set", () => {
            const config = { projectRoot: "/test" };
            const result = mergeWithEnv(config);
            expect(result).toEqual({ projectRoot: "/test" });
        });

        it("should merge CMTX_PROJECT_ROOT from env", () => {
            process.env.CMTX_PROJECT_ROOT = "/env/root";
            const result = mergeWithEnv({});
            expect(result.projectRoot).toBe("/env/root");
        });

        it("should merge CMTX_OSS_BUCKET into adapters.oss.bucket", () => {
            process.env.CMTX_OSS_BUCKET = "env-bucket";
            const result = mergeWithEnv({});
            expect(result.adapters).toBeDefined();
            expect(result.adapters?.oss).toBeDefined();
            expect(result.adapters?.oss?.bucket).toBe("env-bucket");
        });

        it("should merge CMTX_DEFAULT_ADAPTER", () => {
            process.env.CMTX_DEFAULT_ADAPTER = "oss";
            const result = mergeWithEnv({});
            expect(result.defaultAdapter).toBe("oss");
        });

        it("should merge all env vars at once", () => {
            process.env.CMTX_PROJECT_ROOT = "/root";
            process.env.CMTX_OSS_BUCKET = "bucket";
            process.env.CMTX_DEFAULT_ADAPTER = "oss";
            const result = mergeWithEnv({ projectRoot: "/orig" });
            expect(result.projectRoot).toBe("/root");
            expect(result.adapters?.oss?.bucket).toBe("bucket");
            expect(result.defaultAdapter).toBe("oss");
        });

        it("should preserve existing adapter fields when merging env", () => {
            process.env.CMTX_OSS_BUCKET = "env-bucket";
            const result = mergeWithEnv({
                adapters: { oss: { region: "oss-cn-hangzhou" } },
            });
            expect(result.adapters?.oss?.region).toBe("oss-cn-hangzhou");
            expect(result.adapters?.oss?.bucket).toBe("env-bucket");
        });

        it("should not overwrite adapter fields when env not set", () => {
            const result = mergeWithEnv({
                adapters: { oss: { region: "oss-cn-hangzhou", bucket: "cfg-bucket" } },
            });
            expect(result.adapters?.oss?.bucket).toBe("cfg-bucket");
        });

        it("should handle empty config object", () => {
            const result = mergeWithEnv({});
            expect(result).toEqual({});
        });
    });

    describe("loadConfig", () => {
        it("should load config from specified JSON file path", async () => {
            const configPath = join(testDir, "my-config.json");
            await writeFile(
                configPath,
                JSON.stringify({ projectRoot: "/test", defaultAdapter: "oss" }),
                "utf-8",
            );

            const result = await loadConfig(configPath);
            expect(result.projectRoot).toBe("/test");
            expect(result.defaultAdapter).toBe("oss");
        });

        it("should return empty object for non-existent config path", async () => {
            const result = await loadConfig("/nonexistent/cmtxrc.json");
            expect(result).toEqual({});
        });

        it("should return empty object when config file is empty", async () => {
            const configPath = join(testDir, "empty.json");
            await writeFile(configPath, "", "utf-8");

            const result = await loadConfig(configPath);
            expect(result).toEqual({});
        });

        it("should load .cmtxrc.json from current directory", async () => {
            const configContent = JSON.stringify({ projectRoot: "/cwd-test" });
            await writeFile(join(testDir, ".cmtxrc.json"), configContent, "utf-8");

            const originalCwd = process.cwd();
            process.chdir(testDir);
            try {
                const result = await loadConfig();
                expect(result.projectRoot).toBe("/cwd-test");
            } finally {
                process.chdir(originalCwd);
            }
        });

        it("should prefer specified config over default search paths", async () => {
            const customPath = join(testDir, "custom.json");
            const defaultPath = join(testDir, ".cmtxrc.json");
            await writeFile(customPath, JSON.stringify({ projectRoot: "/custom" }), "utf-8");
            await writeFile(defaultPath, JSON.stringify({ projectRoot: "/default" }), "utf-8");

            const result = await loadConfig(customPath);
            expect(result.projectRoot).toBe("/custom");
        });

        it("should load config with various fields", async () => {
            const configData = {
                projectRoot: "/project",
                defaultAdapter: "oss",
                adapters: {
                    oss: { region: "oss-cn-hangzhou", bucket: "my-bucket" },
                },
                uploadPrefix: "images/",
                deleteStrategy: "trash",
                allowedExtensions: [".png", ".jpg"],
                maxFileSize: 5242880,
            };
            const configPath = join(testDir, "full.json");
            await writeFile(configPath, JSON.stringify(configData), "utf-8");

            const result = await loadConfig(configPath);
            expect(result.projectRoot).toBe("/project");
            expect(result.defaultAdapter).toBe("oss");
            expect(result.adapters?.oss?.region).toBe("oss-cn-hangzhou");
            expect(result.uploadPrefix).toBe("images/");
            expect(result.deleteStrategy).toBe("trash");
            expect(result.allowedExtensions).toEqual([".png", ".jpg"]);
            expect(result.maxFileSize).toBe(5242880);
        });
    });
});
