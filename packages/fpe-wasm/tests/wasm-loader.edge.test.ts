import { vi, describe, it, expect } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
    const actual: any = await importOriginal();
    return {
        ...actual,
        existsSync: vi.fn((...args: any[]) => actual.existsSync(...args)),
        readFileSync: vi.fn((...args: any[]) => actual.readFileSync(...args)),
    };
});

import { isWasmLoaded } from "../src/index.js";

describe("locateWasmFile", () => {
    it("should log warning for nonexistent WASM path", async () => {
        const fsMod = await import("node:fs");
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        (fsMod.existsSync as any).mockReturnValueOnce(false);

        vi.resetModules();
        const mod = await import("../src/index.js");

        try {
            await mod.loadWASM();
        } catch {
            // init() fallback fails without WASM file — expected
        }

        expect(warnSpy).toHaveBeenCalled();
        expect(warnSpy.mock.calls[0][0]).toContain("WASM file not found");

        warnSpy.mockRestore();
    });
});

describe("loadWASM with invalid buffer", () => {
    it("should throw gracefully for invalid buffer", async () => {
        vi.resetModules();
        const mod = await import("../src/index.js");
        const invalidBuffer = new Uint8Array([0, 0, 0, 0]);
        await expect(mod.loadWASM({ data: invalidBuffer })).rejects.toThrow();
    });
});

describe("isWasmLoaded", () => {
    it("should return boolean", () => {
        expect(typeof isWasmLoaded()).toBe("boolean");
    });
});
