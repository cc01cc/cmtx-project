import { join } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import {
    getConfigDirPath,
    getConfigFilePath,
    getStorageConfig,
    getDownloadConfigFromCmtx,
    getTransferConfigFromCmtx,
    getResizeDomains,
    getAddSectionNumbersConfig,
    getPresets,
    getGlobalRulesConfig,
    getPresignedUrlDomains,
    getCurrentWorkspaceFolder,
    getWorkspaceFolderForDocument,
    setupConfigListener,
} from "../../../src/infra/cmtx-config";

vi.mock("../../../src/infra/unified-logger", () => ({
    getUnifiedLogger: vi.fn(() => ({
        error: vi.fn(),
        warn: vi.fn(),
        info: vi.fn(),
        debug: vi.fn(),
    })),
    getModuleLogger: vi.fn(() => ({
        error: vi.fn(),
        warn: vi.fn(),
        info: vi.fn(),
        debug: vi.fn(),
    })),
}));

const mockWorkspaceFolder = { uri: { fsPath: "/test/workspace" }, name: "test", index: 0 };

describe("getConfigDirPath", () => {
    beforeEach(() => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn().mockReturnValue(".cmtx"),
        });
    });

    it("should return joined path for relative configDir", () => {
        const result = getConfigDirPath(mockWorkspaceFolder as any);
        expect(result).toBe(join("/test/workspace", ".cmtx"));
    });

    it("should return absolute configDir as-is", () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn().mockReturnValue("/custom/path"),
        });
        const result = getConfigDirPath(mockWorkspaceFolder as any);
        expect(result).toBe("/custom/path");
    });

    it("should use default configDir when not configured", () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn().mockReturnValue(".cmtx"),
        });
        const result = getConfigDirPath(mockWorkspaceFolder as any);
        expect(result).toBe(join("/test/workspace", ".cmtx"));
    });
});

describe("getConfigFilePath", () => {
    beforeEach(() => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn().mockReturnValue(".cmtx"),
        });
    });

    it("should return config.yaml path inside configDir", () => {
        const result = getConfigFilePath(mockWorkspaceFolder as any);
        expect(result).toBe(join("/test/workspace", ".cmtx", "config.yaml"));
    });
});

describe("getStorageConfig", () => {
    it("should return storage config by id", () => {
        const storages = {
            default: {
                adapter: "aliyun-oss",
                config: { bucket: "default-bucket", region: "oss-cn-hangzhou" },
            },
            backup: {
                adapter: "tencent-cos",
                config: { bucket: "backup-bucket", region: "ap-guangzhou" },
            },
        };
        const config = { version: "v2", storages };

        const result = getStorageConfig(config, "backup");
        expect(result).toBe(storages.backup);
    });

    it("should return default storage when no id given", () => {
        const storages = {
            default: {
                adapter: "aliyun-oss",
                config: { bucket: "default-bucket", region: "oss-cn-hangzhou" },
            },
        };
        const config = {
            version: "v2",
            storages,
            rules: { "upload-images": { useStorage: "default" } },
        };

        const result = getStorageConfig(config);
        expect(result).toBe(storages.default);
    });

    it("should use upload-images useStorage when no id given", () => {
        const storages = {
            primary: {
                adapter: "aliyun-oss",
                config: { bucket: "primary-bucket", region: "oss-cn-hangzhou" },
            },
        };
        const config = {
            version: "v2",
            storages,
            rules: { "upload-images": { useStorage: "primary" } },
        };

        const result = getStorageConfig(config);
        expect(result).toBe(storages.primary);
    });

    it("should return undefined for missing storage id", () => {
        const config = {
            version: "v2",
            storages: { default: { adapter: "aliyun-oss", config: { bucket: "b", region: "r" } } },
        };
        const result = getStorageConfig(config, "nonexistent");
        expect(result).toBeUndefined();
    });

    it("should return undefined when no storages exist", () => {
        const config = { version: "v2" };
        const result = getStorageConfig(config, "default");
        expect(result).toBeUndefined();
    });
});

describe("getDownloadConfigFromCmtx", () => {
    it("should return default useStorage when no rule configured", () => {
        const config = { version: "v2" };
        const result = getDownloadConfigFromCmtx(config);
        expect(result).toEqual({ useStorage: "default" });
    });

    it("should return configured useStorage", () => {
        const config = { version: "v2", rules: { "download-images": { useStorage: "cdn" } } };
        const result = getDownloadConfigFromCmtx(config);
        expect(result).toEqual({ useStorage: "cdn" });
    });
});

describe("getTransferConfigFromCmtx", () => {
    it("should return default values when no rule configured", () => {
        const config = { version: "v2" };
        const result = getTransferConfigFromCmtx(config);
        expect(result).toEqual({
            targetStorage: { useStorage: "default", domain: "" },
            sourceStorages: [],
            namingTemplate: "{name}.{ext}",
            prefix: "",
            deleteSource: false,
            concurrency: 5,
        });
    });

    it("should return configured transfer values", () => {
        const config = {
            version: "v2",
            rules: {
                "transfer-images": {
                    targetStorage: { useStorage: "dest", domain: "cdn.example.com" },
                    sourceStorages: [{ domain: "src.example.com", useStorage: "src" }],
                    namingTemplate: "{md5}.{ext}",
                    prefix: "images/",
                    deleteSource: true,
                    concurrency: 3,
                },
            },
        };
        const result = getTransferConfigFromCmtx(config);
        expect(result).toEqual({
            targetStorage: { useStorage: "dest", domain: "cdn.example.com" },
            sourceStorages: [{ domain: "src.example.com", useStorage: "src" }],
            namingTemplate: "{md5}.{ext}",
            prefix: "images/",
            deleteSource: true,
            concurrency: 3,
        });
    });

    it("should handle partial targetStorage", () => {
        const config = {
            version: "v2",
            rules: { "transfer-images": { targetStorage: { useStorage: "dest" } } },
        };
        const result = getTransferConfigFromCmtx(config);
        expect(result.targetStorage).toEqual({ useStorage: "dest", domain: "" });
    });
});

describe("getResizeDomains", () => {
    it("should return empty array when no resize rule", () => {
        const config = { version: "v2" };
        const result = getResizeDomains(config);
        expect(result).toEqual([]);
    });

    it("should return domains with default provider", () => {
        const config = {
            version: "v2",
            rules: { "resize-image": { domains: [{ domain: "img.example.com" }] } },
        };
        const result = getResizeDomains(config);
        expect(result).toEqual([{ domain: "img.example.com", provider: "html" }]);
    });

    it("should return domains with specified provider", () => {
        const config = {
            version: "v2",
            rules: {
                "resize-image": {
                    domains: [
                        { domain: "oss.example.com", provider: "aliyun-oss" },
                        { domain: "cos.example.com", provider: "tencent-cos" },
                    ],
                },
            },
        };
        const result = getResizeDomains(config);
        expect(result).toEqual([
            { domain: "oss.example.com", provider: "aliyun-oss" },
            { domain: "cos.example.com", provider: "tencent-cos" },
        ]);
    });
});

describe("getAddSectionNumbersConfig", () => {
    it("should return default values when no rule configured", () => {
        const config = { version: "v2" };
        const result = getAddSectionNumbersConfig(config);
        expect(result).toEqual({ minLevel: 2, maxLevel: 6, startLevel: 2, separator: "." });
    });

    it("should return configured values", () => {
        const config = {
            version: "v2",
            rules: {
                "add-section-numbers": { minLevel: 1, maxLevel: 4, startLevel: 1, separator: "-" },
            },
        };
        const result = getAddSectionNumbersConfig(config);
        expect(result).toEqual({ minLevel: 1, maxLevel: 4, startLevel: 1, separator: "-" });
    });

    it("should return defaults for partial config", () => {
        const config = {
            version: "v2",
            rules: { "add-section-numbers": { minLevel: 3 } },
        };
        const result = getAddSectionNumbersConfig(config);
        expect(result.minLevel).toBe(3);
        expect(result.maxLevel).toBe(6);
        expect(result.startLevel).toBe(2);
        expect(result.separator).toBe(".");
    });
});

describe("getPresets", () => {
    it("should return empty object when no presets", () => {
        const config = { version: "v2" };
        const result = getPresets(config);
        expect(result).toEqual({});
    });

    it("should return presets when configured", () => {
        const config = {
            version: "v2",
            presets: {
                simple: ["rule1", "rule2"],
                full: { id: "full", name: "Full", steps: [] },
            },
        };
        const result = getPresets(config);
        expect(result).toEqual(config.presets);
    });
});

describe("getGlobalRulesConfig", () => {
    it("should return empty object when no rules", () => {
        const config = { version: "v2" };
        const result = getGlobalRulesConfig(config);
        expect(result).toEqual({});
    });

    it("should return rules when configured", () => {
        const config = {
            version: "v2",
            rules: { "upload-images": { concurrency: 5 } },
        };
        const result = getGlobalRulesConfig(config);
        expect(result).toEqual({ "upload-images": { concurrency: 5 } });
    });
});

describe("getPresignedUrlDomains", () => {
    it("should return empty array when no presignedUrls", () => {
        const config = { version: "v2" };
        const result = getPresignedUrlDomains(config);
        expect(result).toEqual([]);
    });

    it("should return domains when configured", () => {
        const config = {
            version: "v2",
            presignedUrls: {
                domains: [{ domain: "img.example.com", useStorage: "default" }],
            },
        };
        const result = getPresignedUrlDomains(config);
        expect(result).toEqual([{ domain: "img.example.com", useStorage: "default" }]);
    });
});

describe("getCurrentWorkspaceFolder", () => {
    beforeEach(() => {
        (vscode.window as any).activeTextEditor = undefined;
        (vscode.workspace as any).workspaceFolders = undefined;
    });

    it("should return undefined when no editor and no workspace folders", () => {
        const result = getCurrentWorkspaceFolder();
        expect(result).toBeUndefined();
    });

    it("should return first workspace folder when no active editor", () => {
        (vscode.workspace as any).workspaceFolders = [mockWorkspaceFolder];
        const result = getCurrentWorkspaceFolder();
        expect(result).toBe(mockWorkspaceFolder);
    });
});

describe("getWorkspaceFolderForDocument", () => {
    beforeEach(() => {
        (vscode.workspace as any).getWorkspaceFolder = vi.fn().mockReturnValue(undefined);
    });

    it("should return undefined when document is not in workspace", () => {
        const mockDocument = { uri: { fsPath: "/outside/file.md" } };
        const result = getWorkspaceFolderForDocument(mockDocument as any);
        expect(result).toBeUndefined();
    });

    it("should return workspace folder when document is in workspace", () => {
        (vscode.workspace as any).getWorkspaceFolder = vi.fn().mockReturnValue(mockWorkspaceFolder);
        const mockDocument = { uri: { fsPath: "/test/workspace/file.md" } };
        const result = getWorkspaceFolderForDocument(mockDocument as any);
        expect(result).toBe(mockWorkspaceFolder);
    });
});

describe("setupConfigListener", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (vscode.workspace as any).onDidChangeConfiguration = vi.fn(() => ({ dispose: vi.fn() }));
    });

    it("should call callback immediately", () => {
        const callback = vi.fn();
        setupConfigListener(callback);
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("should handle config change events", () => {
        const callback = vi.fn();
        setupConfigListener(callback);

        const handler = vi.mocked(vscode.workspace.onDidChangeConfiguration).mock.calls[0][0];
        handler({ affectsConfiguration: (section: string) => section === "cmtx" });

        expect(callback).toHaveBeenCalledTimes(2);
    });

    it("should not trigger callback for unrelated config changes", () => {
        const callback = vi.fn();
        setupConfigListener(callback);

        const handler = vi.mocked(vscode.workspace.onDidChangeConfiguration).mock.calls[0][0];
        handler({ affectsConfiguration: (section: string) => section === "other" });

        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("should return a Disposable", () => {
        const result = setupConfigListener();
        expect(result).toBeDefined();
        expect(typeof result.dispose).toBe("function");
    });

    it("should handle callback throwing", () => {
        const failing = vi.fn(() => {
            throw new Error("callback error");
        });
        const result = setupConfigListener(failing);
        expect(result).toBeDefined();
        expect(typeof result.dispose).toBe("function");
    });
});
