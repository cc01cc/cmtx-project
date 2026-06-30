import { describe, expect, it } from "vitest";
import { renderWechatMarkdown } from "../src/preset/wechat/render.js";

describe("renderWechatMarkdown", () => {
    it("should return correct result format", () => {
        const result = renderWechatMarkdown("# Hello");
        expect(result.format).toBe("html");
        expect(result.platform).toBe("wechat");
        expect(typeof result.content).toBe("string");
    });

    it("should render markdown to HTML", () => {
        const result = renderWechatMarkdown("# Hello World");
        expect(result.content).toContain("<h1 ");
        expect(result.content).toContain("Hello World");
    });

    it("should apply wechat theme inline styles to h1", () => {
        const result = renderWechatMarkdown("# Title");
        expect(result.content).toContain('style="');
        expect(result.content).toContain("font-size: 1.55em");
        expect(result.content).toContain("font-weight: 700");
    });

    it("should apply wechat theme to paragraphs", () => {
        const result = renderWechatMarkdown("Hello paragraph");
        const pContent = result.content.match(/<p[^>]*>Hello paragraph<\/p>/);
        expect(pContent).not.toBeNull();
        expect(result.content).toContain("line-height: 1.75");
    });

    it("should apply wechat theme to blockquotes", () => {
        const result = renderWechatMarkdown("> A quote");
        expect(result.content).toContain("border-left: 4px solid #0969da");
    });

    it("should apply wechat theme to tables", () => {
        const md = "| A | B |\n|---|---|\n| 1 | 2 |";
        const result = renderWechatMarkdown(md);
        expect(result.content).toContain("border-collapse: collapse");
    });

    it("should apply wechat theme to images", () => {
        const result = renderWechatMarkdown("![alt](img.png)");
        expect(result.content).toContain("max-width: 100%");
    });

    it("should apply wechat theme to code blocks", () => {
        const result = renderWechatMarkdown("```js\nx = 1\n```");
        // pre code selector in wechatTheme
        expect(result.content).toContain("font-family: Menlo, Consolas, monospace");
    });

    it("should handle empty input", () => {
        const result = renderWechatMarkdown("");
        expect(result.content).toBe("");
        expect(result.format).toBe("html");
    });

    it("should handle markdown with multiple elements", () => {
        const md = "# Title\n\nParagraph with **bold** and *italic*.\n\n- item 1\n- item 2";
        const result = renderWechatMarkdown(md);
        expect(result.content).toContain("<h1 ");
        expect(result.content).toContain("<p ");
        expect(result.content).toContain("<strong ");
        expect(result.content).toContain("<em ");
        expect(result.content).toContain("<ul ");
        expect(result.content).toContain("<li ");
    });
});
