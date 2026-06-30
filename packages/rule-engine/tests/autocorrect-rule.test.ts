import { describe, expect, it, vi, beforeEach } from "vitest";
import { autocorrectRule } from "../src/rules/built-in/autocorrect-rule.js";
import type { RuleContext } from "../src/rules/rule-types.js";

const mockFormatFor = vi.fn();
const mockIsWasmLoaded = vi.fn();
const mockLoadWASM = vi.fn();
const mockLoadConfig = vi.fn();

vi.mock("@cmtx/autocorrect-wasm", () => ({
    formatFor: (...args: unknown[]) => mockFormatFor(...args),
    isWasmLoaded: (...args: unknown[]) => mockIsWasmLoaded(...args),
    loadWASM: (...args: unknown[]) => mockLoadWASM(...args),
    loadConfig: (...args: unknown[]) => mockLoadConfig(...args),
}));

const createContext = (document: string, filePath = "/test.md"): RuleContext => ({
    document,
    filePath,
});

describe("autocorrectRule", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockIsWasmLoaded.mockReturnValue(true);
        mockFormatFor.mockImplementation((doc: string) => doc);
    });

    it("should call formatFor with correct arguments", async () => {
        mockFormatFor.mockReturnValue("Corrected text");
        const doc = "Hello你好";
        const result = await autocorrectRule.execute(createContext(doc));

        expect(mockFormatFor).toHaveBeenCalledWith(doc, "markdown");
        expect(result.modified).toBe(true);
        expect(result.content).toBe("Corrected text");
    });

    it("should load WASM if not loaded", async () => {
        mockIsWasmLoaded.mockReturnValue(false);
        mockLoadWASM.mockResolvedValue(undefined);
        mockFormatFor.mockReturnValue("result");

        await autocorrectRule.execute(createContext("test"));

        expect(mockLoadWASM).toHaveBeenCalled();
    });

    it("should handle errors gracefully", async () => {
        mockFormatFor.mockImplementation(() => {
            throw new Error("WASM error");
        });

        const doc = "test";
        const result = await autocorrectRule.execute(createContext(doc));

        expect(result.modified).toBe(false);
        expect(result.content).toBe(doc);
        expect(result.messages?.[0]).toContain("WASM error");
    });

    it("should return unmodified when no correction needed", async () => {
        mockFormatFor.mockImplementation((doc: string) => doc);

        const doc = "No changes needed";
        const result = await autocorrectRule.execute(createContext(doc));

        expect(result.modified).toBe(false);
        expect(result.content).toBe(doc);
        expect(result.messages?.[0]).toContain("无需纠正");
    });

    it("should infer file type from file path", async () => {
        mockFormatFor.mockReturnValue("corrected");

        await autocorrectRule.execute({ document: "test", filePath: "/path/file.html" });
        expect(mockFormatFor).toHaveBeenCalledWith("test", "html");

        await autocorrectRule.execute({ document: "test", filePath: "/path/file.ts" });
        expect(mockFormatFor).toHaveBeenCalledWith("test", "typescript");

        await autocorrectRule.execute({ document: "test", filePath: "/path/file.json" });
        expect(mockFormatFor).toHaveBeenCalledWith("test", "json");

        await autocorrectRule.execute({ document: "test", filePath: "/path/file.py" });
        expect(mockFormatFor).toHaveBeenCalledWith("test", "python");
    });

    it("should handle unknown extension as text", async () => {
        mockFormatFor.mockReturnValue("corrected");

        await autocorrectRule.execute({ document: "test", filePath: "/path/file.unknown" });
        expect(mockFormatFor).toHaveBeenCalledWith("test", "text");
    });

    it("should handle configPath loading", async () => {
        mockFormatFor.mockReturnValue("corrected");
        const result = await autocorrectRule.execute(createContext("Hello 你好"), {
            configPath: "/nonexistent/.autocorrectrc",
        });

        expect(result.modified).toBe(true);
        expect(result.content).toBe("corrected");
    });

    it("should include file type in success message", async () => {
        mockFormatFor.mockReturnValue("corrected text");

        const result = await autocorrectRule.execute(createContext("Hello你好"));
        expect(result.messages?.[0]).toContain("markdown");
    });

    it("should report error when WASM loading fails", async () => {
        mockIsWasmLoaded.mockReturnValue(false);
        mockLoadWASM.mockRejectedValue(new Error("Failed to load WASM"));

        const doc = "test";
        const result = await autocorrectRule.execute(createContext(doc));

        expect(result.modified).toBe(false);
        expect(result.content).toBe(doc);
        expect(result.messages?.[0]).toContain("Failed to load WASM");
    });
});
