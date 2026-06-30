import { describe, expect, it } from "vitest";
import {
    createIgnorer,
    formatForType,
    formatText,
    lintForType,
    loadAutoCorrectConfig,
} from "../src/autocorrect.js";

describe("autocorrect functions", () => {
    describe("formatText", () => {
        it("should format plain text with AutoCorrect rules", () => {
            const result = formatText("学习如何用Rust构建Application");
            expect(result).toContain("Rust");
            expect(result).toContain("Application");
        });

        it("should handle empty string", () => {
            const result = formatText("");
            expect(result).toBe("");
        });

        it("should handle strings without mixed content", () => {
            const result = formatText("纯中文文本");
            expect(result).toBe("纯中文文本");
        });

        it("should handle English only text", () => {
            const result = formatText("Hello World");
            expect(result).toBe("Hello World");
        });

        it("should handle special unicode and emoji content", () => {
            const result = formatText("Hello😊World");
            expect(result).toContain("Hello");
            expect(result).toContain("World");
            expect(result).toContain("😊");
        });

        it("should handle text with only numbers", () => {
            const result = formatText("12345");
            expect(result).toBe("12345");
        });
    });

    describe("formatForType", () => {
        it("should format content for specific file type", () => {
            const result = formatForType("# Hello World", "markdown");
            expect(typeof result).toBe("string");
        });

        it("should handle different file types", () => {
            const mdResult = formatForType("test", "md");
            const tsResult = formatForType("test", "ts");
            expect(typeof mdResult).toBe("string");
            expect(typeof tsResult).toBe("string");
        });

        it("should handle empty content", () => {
            const result = formatForType("", "markdown");
            // formatForType returns JSON string when wasm returns object
            expect(typeof result).toBe("string");
        });

        it("should throw on null content", () => {
            // WASM bindings cannot read .length of null
            expect(() => formatForType(null as unknown as string, "markdown")).toThrow();
        });

        it("should throw on undefined content", () => {
            expect(() => formatForType(undefined as unknown as string, "markdown")).toThrow();
        });

        it("should return format result JSON for already-correct input", () => {
            const result = formatForType("Hello World", "markdown");
            // format_for returns FormatResult object serialized to JSON
            expect(result).toContain("Hello World");
            expect(result).toContain("out");
        });

        it("should format Chinese-English mixed content with file type", () => {
            const result = formatForType("学习如何用Rust构建Application", "markdown");
            expect(result).toContain("Rust");
            expect(result).toContain("Application");
        });
    });

    describe("lintForType", () => {
        it("should lint content and return results", () => {
            const result = lintForType("学习如何用Rust构建Application", "markdown");
            expect(result).toBeDefined();
        });

        it("should return LintResult object for clean content", () => {
            const result = lintForType("纯中文文本", "markdown");
            expect(result).toBeDefined();
            expect(typeof result).toBe("object");
            expect(result).toHaveProperty("filepath");
            expect(result).toHaveProperty("lines");
            expect(result).toHaveProperty("error");
        });

        it("should handle empty content for linting", () => {
            const result = lintForType("", "markdown");
            expect(result).toBeDefined();
            expect(result.lines).toEqual([]);
            expect(result.error).toBe("");
            expect(typeof result.filepath).toBe("string");
        });

        it("should return properly structured lines array for mixed content", () => {
            const result = lintForType("学习如何用Rust构建Application", "markdown");
            expect(result).toBeDefined();
            expect(Array.isArray(result.lines)).toBe(true);
            expect(result.lines.length).toBeGreaterThan(0);
            for (const issue of result.lines) {
                expect(issue).toHaveProperty("l");
                expect(typeof issue.l).toBe("number");
                expect(issue).toHaveProperty("c");
                expect(typeof issue.c).toBe("number");
                expect(issue).toHaveProperty("new");
                expect(typeof issue.new).toBe("string");
                expect(issue).toHaveProperty("old");
                expect(typeof issue.old).toBe("string");
                expect(issue).toHaveProperty("severity");
                expect(typeof issue.severity).toBe("number");
            }
        });

        it("should include error field as empty string for valid content", () => {
            const result = lintForType("学习如何用Rust构建Application", "markdown");
            expect(result.error).toBe("");
        });
    });

    describe("loadAutoCorrectConfig", () => {
        it("should load valid JSON config", () => {
            const config = loadAutoCorrectConfig(
                '{"rules": {"space_between_chinese_and_latin": true}}',
            );
            expect(config).toBeDefined();
            expect(typeof config).toBe("object");
        });

        it("should load empty config", () => {
            const config = loadAutoCorrectConfig("{}");
            expect(config).toBeDefined();
        });

        it("should load config with fileTypes", () => {
            const config = loadAutoCorrectConfig('{"fileTypes": {".md": true}}');
            expect(config).toBeDefined();
        });
    });

    describe("createIgnorer", () => {
        it("should create ignorer with valid path", () => {
            const ignorer = createIgnorer("/tmp");
            expect(ignorer).toBeDefined();
            expect(typeof ignorer.isIgnored).toBe("function");
        });

        it("should check ignore status for a path", () => {
            const ignorer = createIgnorer("/tmp");
            const result = ignorer.isIgnored("test.txt");
            expect(typeof result).toBe("boolean");
        });

        it("should work with project root directory", () => {
            const ignorer = createIgnorer(".");
            expect(typeof ignorer.isIgnored("node_modules/test.js")).toBe("boolean");
        });
    });
});
