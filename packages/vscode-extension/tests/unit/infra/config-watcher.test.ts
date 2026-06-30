import { describe, expect, it, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import * as cmtxConfig from "../../../src/infra/cmtx-config.js";

describe("config-watcher", () => {
    let setOutputChannel: (typeof import("../../../src/infra/config-watcher.js"))["setOutputChannel"];
    let createConfigWatcher: (typeof import("../../../src/infra/config-watcher.js"))["createConfigWatcher"];

    beforeEach(async () => {
        vi.clearAllMocks();
        const mod = await import("../../../src/infra/config-watcher.js");
        setOutputChannel = mod.setOutputChannel;
        createConfigWatcher = mod.createConfigWatcher;
    });

    it("should set output channel without error", () => {
        const channel = vscode.window.createOutputChannel("test");
        expect(() => setOutputChannel(channel)).not.toThrow();
    });

    it("should create watcher and return disposable when workspace folder exists", () => {
        vi.spyOn(cmtxConfig, "getCurrentWorkspaceFolder").mockReturnValue("/test/workspace");
        const context = { subscriptions: { push: vi.fn() } } as unknown as vscode.ExtensionContext;
        const watcher = createConfigWatcher(context);
        expect(watcher).toBeDefined();
        expect(typeof watcher.dispose).toBe("function");
    });

    it("should return noop disposable when no workspace folder", () => {
        vi.spyOn(cmtxConfig, "getCurrentWorkspaceFolder").mockReturnValue(undefined);
        const context = { subscriptions: { push: vi.fn() } } as unknown as vscode.ExtensionContext;
        const watcher = createConfigWatcher(context);
        expect(watcher).toBeDefined();
        expect(typeof watcher.dispose).toBe("function");
    });
});
