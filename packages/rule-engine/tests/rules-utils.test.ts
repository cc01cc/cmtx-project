import { describe, expect, it, vi } from "vitest";
import { MemoryDocumentAccessor } from "../src/rules/utils/memory-document-accessor.js";
import { readSourceFile } from "../src/rules/utils/read-source-file.js";
import { resolveTemplate } from "../src/rules/utils/resolve-template.js";

describe("MemoryDocumentAccessor", () => {
    it("should read initial content", async () => {
        const accessor = new MemoryDocumentAccessor("Hello World");
        expect(await accessor.readText()).toBe("Hello World");
    });

    it("should use default identifier", () => {
        const accessor = new MemoryDocumentAccessor("");
        expect(accessor.identifier).toBe("memory-document");
    });

    it("should accept custom identifier", () => {
        const accessor = new MemoryDocumentAccessor("", "custom-id");
        expect(accessor.identifier).toBe("custom-id");
    });

    it("should apply single replacement", async () => {
        const accessor = new MemoryDocumentAccessor("Hello World");
        const result = await accessor.applyReplacements([
            { offset: 6, length: 5, newText: "There" },
        ]);
        expect(result).toBe(true);
        expect(await accessor.readText()).toBe("Hello There");
    });

    it("should apply multiple replacements in reverse order", async () => {
        const accessor = new MemoryDocumentAccessor("abc123def456");
        const result = await accessor.applyReplacements([
            { offset: 0, length: 3, newText: "XYZ" },
            { offset: 6, length: 3, newText: "UVW" },
        ]);
        expect(result).toBe(true);
        expect(await accessor.readText()).toBe("XYZ123UVW456");
    });

    it("should return false for empty ops", async () => {
        const accessor = new MemoryDocumentAccessor("content");
        const result = await accessor.applyReplacements([]);
        expect(result).toBe(false);
        expect(await accessor.readText()).toBe("content");
    });

    it("should handle overlapping replacements (reverse order)", async () => {
        const accessor = new MemoryDocumentAccessor("abcdef");
        // Since sorted by offset desc, offset 2 is processed before offset 0
        await accessor.applyReplacements([
            { offset: 0, length: 2, newText: "XX" },
            { offset: 2, length: 2, newText: "YY" },
        ]);
        expect(await accessor.readText()).toBe("XXYYef");
    });
});

describe("readSourceFile", () => {
    it("should return empty string for nonexistent file", async () => {
        const content = await readSourceFile("/nonexistent/file-12345.md");
        expect(content).toBe("");
    });
});

describe("resolveTemplate", () => {
    const contexts = {
        rule: {
            target: { title: "My Title", slug: "my-title" },
            source: { title: "Original" },
        },
        input: { user: "test" },
        env: { NODE_ENV: "test" },
    };

    it("should resolve simple template path", () => {
        const result = resolveTemplate("${rule.target.title}", contexts);
        expect(result).toBe("My Title");
    });

    it("should resolve nested paths", () => {
        const result = resolveTemplate("${rule.target.title} / ${rule.source.title}", contexts);
        expect(result).toBe("My Title / Original");
    });

    it("should keep unresolved paths as-is", () => {
        const result = resolveTemplate("${nonexistent.path}", contexts);
        expect(result).toBe("${nonexistent.path}");
    });

    it("should resolve partial path when value is null", () => {
        const result = resolveTemplate("${rule.target.nonexistent}", contexts);
        expect(result).toBe("${rule.target.nonexistent}");
    });

    it("should resolve env variables", () => {
        const result = resolveTemplate("${env.NODE_ENV}", contexts);
        expect(result).toBe("test");
    });

    it("should resolve input variables", () => {
        const result = resolveTemplate("${input.user}", contexts);
        expect(result).toBe("test");
    });

    it("should handle template without variables", () => {
        const result = resolveTemplate("static text", contexts);
        expect(result).toBe("static text");
    });

    it("should handle empty template", () => {
        const result = resolveTemplate("", contexts);
        expect(result).toBe("");
    });

    it("should convert values to string", () => {
        const ctx = {
            rule: { target: { count: 42 }, source: {} },
            input: {},
            env: {},
        };
        const result = resolveTemplate("${rule.target.count}", ctx);
        expect(result).toBe("42");
    });
});
