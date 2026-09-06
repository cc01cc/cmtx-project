import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { extractLinks, checkLocalLinks } from "../src/utils/link-check.js";

describe("extractLinks error/edge cases", () => {
    it("should handle invalid URL for filterDomain gracefully", () => {
        const text = "![img](https://valid.example.com/img.png)";
        const links = extractLinks(text, { filterDomain: "invalid domain!" });
        expect(links.remote).toHaveLength(0);
    });

    it("should include trailing backtick in markdown URL (regex match)", () => {
        const text = "![img](https://example.com/img.png`)";
        const links = extractLinks(text);
        expect(links.remote[0]).not.toContain(" ");
    });

    it("should extract both http and https URLs", () => {
        const text = `
            ![http](http://example.com/a.png)
            ![https](https://example.com/b.png)
        `;
        const links = extractLinks(text);
        expect(links.remote).toEqual(["http://example.com/a.png", "https://example.com/b.png"]);
    });

    it("should extract protocol-relative URLs", () => {
        const text = "![img](//cdn.example.com/img.png)";
        const links = extractLinks(text);
        expect(links.remote).toEqual(["//cdn.example.com/img.png"]);
    });

    it("should handle text with no URLs at all", () => {
        const links = extractLinks("This is plain text without any URL");
        expect(links.remote).toHaveLength(0);
        expect(links.local).toHaveLength(0);
    });

    it("should handle URLs with query parameters", () => {
        const text = "![img](https://example.com/img.png?w=800&h=600)";
        const links = extractLinks(text);
        expect(links.remote).toEqual(["https://example.com/img.png?w=800&h=600"]);
    });

    it("should handle URLs with URL-encoded characters", () => {
        const text = "![img](https://example.com/image%20with%20spaces.png)";
        const links = extractLinks(text);
        expect(links.remote).toEqual(["https://example.com/image%20with%20spaces.png"]);
    });

    it("should handle email addresses (not extractable as URLs)", () => {
        const text = "Contact us at hello@example.com";
        const links = extractLinks(text);
        expect(links.remote).toHaveLength(0);
    });

    it("should handle includeLocal with absolute paths", () => {
        const text = "![local](/absolute/path/image.png)";
        const links = extractLinks(text, { includeLocal: true });
        expect(links.local).toEqual(["/absolute/path/image.png"]);
    });
});

describe("checkLocalLinks edge cases", () => {
    it("should resolve absolute paths correctly", async () => {
        const result = await checkLocalLinks(["/tmp"], "/nonexistent-base");
        const entry = result.results[0];
        expect(entry.absPath).toBe(resolve("/tmp"));
    });

    it("should handle empty paths array", async () => {
        const result = await checkLocalLinks([], "/tmp");
        expect(result.total).toBe(0);
        expect(result.existsCount).toBe(0);
        expect(result.missingCount).toBe(0);
    });
});
