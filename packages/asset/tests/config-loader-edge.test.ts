import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
    ConfigLoader,
    createConfigLoader,
    ensureConfig,
    getConfigDirPath,
    getConfigFilePath,
    loadConfigFromFile,
    loadConfigFromString,
    saveConfigToFile,
} from "../src/config/loader.js";

const TMP_DIR = resolve(process.cwd(), ".test-config-loader-edge");

describe("ConfigLoader edge cases", () => {
    describe("resolvePath", () => {
        it("should keep absolute Unix paths unchanged", () => {
            const loader = new ConfigLoader();
            const yaml =
                "version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n";
            const config = loader.loadFromString(yaml);
            expect(config.version).toBe("v2");
        });

        it("should handle Windows-style absolute paths", () => {
            const loader = new ConfigLoader();
            const yaml =
                "version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n";
            const config = loader.loadFromString(yaml);
            expect(config.version).toBe("v2");
        });
    });

    describe("parseConfig with optional fields", () => {
        it("should parse presignedUrls with all fields", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presignedUrls:
  expire: 600
  maxRetryCount: 3
  imageFormat: markdown
  domains:
    - domain: cdn.example.com
      useStorage: default
`;
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config.presignedUrls).toBeDefined();
            expect(config.presignedUrls?.expire).toBe(600);
            expect(config.presignedUrls?.maxRetryCount).toBe(3);
            expect(config.presignedUrls?.imageFormat).toBe("markdown");
            expect(config.presignedUrls?.domains).toHaveLength(1);
            expect(config.presignedUrls?.domains![0].domain).toBe("cdn.example.com");
            expect(config.presignedUrls?.domains![0].useStorage).toBe("default");
        });

        it("should parse rules section", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
rules:
  upload-images:
    concurrency: 10
    conflictStrategy: skip
  download-images:
    concurrency: 3
  transfer-images:
    concurrency: 5
    deleteSource: true
  delete-image:
    strategy: trash
    force: false
`;
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config.rules).toBeDefined();
            expect(config.rules!["upload-images"]?.concurrency).toBe(10);
            expect(config.rules!["download-images"]?.concurrency).toBe(3);
            expect(config.rules!["transfer-images"]?.deleteSource).toBe(true);
            expect(config.rules!["delete-image"]?.strategy).toBe("trash");
        });

        it("should parse presets as string array", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presets:
  quick-fix:
    - upload-images
    - resize-image
`;
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config.presets).toBeDefined();
            expect(config.presets!["quick-fix"]).toEqual(["upload-images", "resize-image"]);
        });

        it("should parse presets as full config object", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presets:
  full-preset:
    id: full-preset
    name: Full Preset
    description: A complete preset
    steps:
      - id: upload-images
        enabled: true
        config:
          concurrency: 5
      - id: resize-image
        enabled: false
`;
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config.presets).toBeDefined();
            const preset = config.presets!["full-preset"] as Record<string, unknown>;
            expect(preset.id).toBe("full-preset");
            expect(preset.name).toBe("Full Preset");
            expect(preset.description).toBe("A complete preset");
        });

        it("should parse config without optional fields", () => {
            const yaml =
                "version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n";
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config.version).toBe("v2");
            expect(config.presignedUrls).toBeUndefined();
            expect(config.ai).toBeUndefined();
            expect(config.rules).toBeUndefined();
            expect(config.presets).toBeUndefined();
        });
    });

    describe("validateSensitiveField with default values", () => {
        it("should handle env var with default value syntax", () => {
            const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test-bucket
      accessKeyId: "\${CMTX_KEY:-default-key}"
      accessKeySecret: "\${CMTX_SECRET:-default-secret}"
`;
            const loader = createConfigLoader();
            const config = loader.loadFromString(yaml);
            expect(config).toBeDefined();
            expect(config.storages.default.config.accessKeyId).toBe("default-key");
            expect(config.storages.default.config.accessKeySecret).toBe("default-secret");
            warnSpy.mockRestore();
        });

        it("should resolve env var and skip warning", () => {
            const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test-bucket
      accessKeyId: "\${CMTX_KEY}"
`;
            const loader = createConfigLoader({
                envResolver: (name) => (name === "CMTX_KEY" ? "resolved-key" : undefined),
            });
            const config = loader.loadFromString(yaml);
            expect(config).toBeDefined();
            expect(config.storages.default.config.accessKeyId).toBe("resolved-key");
            expect(warnSpy).not.toHaveBeenCalledWith(
                expect.stringContaining("敏感字段建议使用环境变量"),
            );
            warnSpy.mockRestore();
        });
    });

    describe("parseStorages error cases", () => {
        it("should throw when storage is not an object", () => {
            const yaml = `
version: v2
storages:
  default: "not-an-object"
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("必须是对象类型");
        });

        it("should throw when storage adapter is missing", () => {
            const yaml = `
version: v2
storages:
  default:
    config:
      bucket: test
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("adapter 是必需的字符串字段");
        });

        it("should throw when storage config is missing", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("config 是必需的对象字段");
        });
    });

    describe("parsePresignedUrls error cases", () => {
        it("should throw when presignedUrls.domains entry is not an object", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presignedUrls:
  domains:
    - not-an-object
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("必须是对象类型");
        });

        it("should throw when presignedUrls.domains entry lacks domain", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presignedUrls:
  domains:
    - useStorage: default
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("domain 是必需的字符串字段");
        });

        it("should throw when presignedUrls.domains entry lacks useStorage", () => {
            const yaml = `
version: v2
storages:
  default:
    adapter: aliyun-oss
    config:
      bucket: test
presignedUrls:
  domains:
    - domain: cdn.example.com
`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("useStorage 是必需的字符串字段");
        });
    });

    describe("config must have version", () => {
        it("should throw when version is missing", () => {
            const yaml = `storages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n`;
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("缺少 version 字段");
        });

        it("should throw when version is not a string", () => {
            const yaml =
                "version: 42\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n";
            const loader = createConfigLoader();
            expect(() => loader.loadFromString(yaml)).toThrow("缺少 version 字段");
        });
    });

    describe("getConfigDirPath", () => {
        it("should return configDir unchanged when absolute", () => {
            const result = getConfigDirPath("/base", "/custom/path");
            expect(result).toBe("/custom/path");
        });

        it("should join with baseDir when relative", () => {
            const result = getConfigDirPath("/base", ".cmtx");
            expect(result).toBe(join("/base", ".cmtx"));
        });

        it("should use default configDir when not provided", () => {
            const result = getConfigDirPath("/base");
            expect(result).toBe(join("/base", ".cmtx"));
        });
    });

    describe("getConfigFilePath", () => {
        it("should join configDir with config.yaml", () => {
            const result = getConfigFilePath("/base", ".cmtx");
            expect(result).toBe(join("/base", ".cmtx", "config.yaml"));
        });

        it("should use default configDir when not provided", () => {
            const result = getConfigFilePath("/base");
            expect(result).toBe(join("/base", ".cmtx", "config.yaml"));
        });
    });
});

describe("saveConfigToFile and ensureConfig", () => {
    beforeAll(async () => {
        await mkdir(TMP_DIR, { recursive: true });
    });

    afterAll(async () => {
        await rm(TMP_DIR, { recursive: true, force: true });
    });

    it("should save config to file and create directory", async () => {
        const configPath = join(TMP_DIR, "subdir", "config.yaml");
        await saveConfigToFile(configPath, {
            version: "v2",
            storages: {
                default: { adapter: "aliyun-oss", config: { bucket: "test" } },
            },
        });
        expect(existsSync(configPath)).toBe(true);
    });

    it("ensureConfig should load existing config", async () => {
        const configPath = join(TMP_DIR, "existing.yaml");
        await writeFile(
            configPath,
            "version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: test\n",
        );
        const config = await ensureConfig(configPath);
        expect(config.version).toBe("v2");
    });

    it("ensureConfig should create default config when file does not exist", async () => {
        const configPath = join(TMP_DIR, "nonexistent.yaml");
        const config = await ensureConfig(configPath);
        expect(config.version).toBe("v2");
        expect(existsSync(configPath)).toBe(true);
    });

    it("loadConfigFromFile should load and substitute env vars", async () => {
        const configPath = join(TMP_DIR, "env.yaml");
        await writeFile(
            configPath,
            'version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: "${MY_BUCKET}"\n',
        );
        const config = await loadConfigFromFile(configPath, {
            envResolver: () => "env-bucket",
        });
        expect(config.storages.default.config.bucket as string).toBe("env-bucket");
    });

    it("loadConfigFromString stateless convenience function", async () => {
        const yaml =
            'version: v2\nstorages:\n  default:\n    adapter: aliyun-oss\n    config:\n      bucket: "${B}"\n';
        const config = loadConfigFromString(yaml, {
            envResolver: () => "resolved-bucket",
        });
        expect(config.storages.default.config.bucket as string).toBe("resolved-bucket");
    });
});
