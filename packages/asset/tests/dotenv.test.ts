/**
 * .env 解析与自动加载测试
 */

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfigLoader } from "../src/config/loader.js";
import { loadEnvForConfig, parseEnvFile } from "../src/config/dotenv.js";

describe("parseEnvFile", () => {
    it("parses basic KEY=VALUE", () => {
        const env = parseEnvFile("A=1\nB=2\n");
        expect(env).toEqual({ A: "1", B: "2" });
    });

    it("skips comments and blank lines", () => {
        const env = parseEnvFile("# comment\n\nFOO=bar\n   \n# another\nBAZ=qux\n");
        expect(env).toEqual({ FOO: "bar", BAZ: "qux" });
    });

    it("ignores export prefix", () => {
        const env = parseEnvFile("export TOKEN=abc\n");
        expect(env).toEqual({ TOKEN: "abc" });
    });

    it("strips surrounding double quotes", () => {
        const env = parseEnvFile('KEY="quoted value"\n');
        expect(env).toEqual({ KEY: "quoted value" });
    });

    it("keeps empty values", () => {
        const env = parseEnvFile("EMPTY=\n");
        expect(env).toEqual({ EMPTY: "" });
    });

    it("keeps '=' inside the value", () => {
        const env = parseEnvFile("URL=https://x.y/z?a=b\n");
        expect(env).toEqual({ URL: "https://x.y/z?a=b" });
    });
});

describe("loadEnvForConfig", () => {
    let tmp: string;

    beforeEach(() => {
        tmp = mkdtempSync(join(tmpdir(), "cmtx-dotenv-"));
    });

    afterEach(() => {
        rmSync(tmp, { recursive: true, force: true });
    });

    it("loads .cmtx/.env and parent/.env with child overriding parent", () => {
        const cmtxDir = join(tmp, ".cmtx");
        mkdirSync(cmtxDir, { recursive: true });
        writeFileSync(join(tmp, ".env"), "SHARED=parent\nONLY_PARENT=pp\n");
        writeFileSync(join(cmtxDir, ".env"), "SHARED=child\nONLY_CHILD=cc\n", { flag: "a" });

        const resolver = loadEnvForConfig(join(cmtxDir, "config.yaml"));

        expect(resolver("SHARED")).toBe("child"); // 子覆盖父
        expect(resolver("ONLY_PARENT")).toBe("pp");
        expect(resolver("ONLY_CHILD")).toBe("cc");
        expect(resolver("MISSING")).toBeUndefined();
    });

    it("loads root .env when config is cmtx.config.yaml at project root", () => {
        writeFileSync(join(tmp, ".env"), "ROOT_KEY=rootval\n");
        const resolver = loadEnvForConfig(join(tmp, "cmtx.config.yaml"));
        expect(resolver("ROOT_KEY")).toBe("rootval");
    });

    it("process.env always wins over .env files", () => {
        writeFileSync(join(tmp, ".env"), "CONF_KEY=fromfile\n");
        const prev = process.env.CONF_KEY;
        process.env.CONF_KEY = "fromprocess";
        try {
            const resolver = loadEnvForConfig(join(tmp, "cmtx.config.yaml"));
            expect(resolver("CONF_KEY")).toBe("fromprocess");
        } finally {
            if (prev === undefined) delete process.env.CONF_KEY;
            else process.env.CONF_KEY = prev;
        }
    });
});

describe("ConfigLoader .env auto-load", () => {
    let tmp: string;

    beforeEach(() => {
        tmp = mkdtempSync(join(tmpdir(), "cmtx-cfg-env-"));
    });

    afterEach(() => {
        rmSync(tmp, { recursive: true, force: true });
    });

    it("resolves ${VAR} from .cmtx/.env without manual export", async () => {
        const cmtxDir = join(tmp, ".cmtx");
        mkdirSync(cmtxDir, { recursive: true });
        writeFileSync(
            join(cmtxDir, "config.yaml"),
            [
                "version: '1.0.0'",
                "storages:",
                "  default:",
                "    adapter: aliyun-oss",
                "    config:",
                "      accessKeyId: \"${CMTX_TEST_KEY}\"",
                "      bucket: test-bucket",
                "",
            ].join("\n"),
        );
        writeFileSync(join(cmtxDir, ".env"), "CMTX_TEST_KEY=ok-from-env\n");

        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        const loader = new ConfigLoader();
        const config = await loader.loadFromFile(join(cmtxDir, "config.yaml"));

        expect(config.storages!.default.config.accessKeyId).toBe("ok-from-env");
        expect(warnSpy).not.toHaveBeenCalledWith(
            expect.stringContaining("环境变量未设置：CMTX_TEST_KEY"),
        );
        warnSpy.mockRestore();
    });

    it("respects autoLoadEnv: false (no .env injection)", async () => {
        const cmtxDir = join(tmp, ".cmtx");
        mkdirSync(cmtxDir, { recursive: true });
        writeFileSync(
            join(cmtxDir, "config.yaml"),
            "version: '1.0.0'\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      accessKeyId: \"${CMTX_TEST_KEY}\"\n      bucket: b\n",
        );
        writeFileSync(join(cmtxDir, ".env"), "CMTX_TEST_KEY=should-not-appear\n");

        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        const loader = new ConfigLoader({ autoLoadEnv: false });
        await loader.loadFromFile(join(cmtxDir, "config.yaml"));

        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining("环境变量未设置：CMTX_TEST_KEY"),
        );
        warnSpy.mockRestore();
    });
});
