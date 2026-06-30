import { describe, expect, it } from "vitest";
import { renderMarkdownAsHtml } from "../src/markdown/render-html.js";

describe("renderMarkdownAsHtml", () => {
    it("should render basic markdown to HTML", () => {
        const html = renderMarkdownAsHtml("# Hello World", {});
        expect(html).toContain("<h1>");
        expect(html).toContain("Hello World");
    });

    it("should render paragraph text", () => {
        const html = renderMarkdownAsHtml("Hello **bold** and *italic* text", {});
        expect(html).toContain("<p>");
        expect(html).toContain("<strong>bold</strong>");
        expect(html).toContain("<em>italic</em>");
    });

    it("should render GFM tables", () => {
        const md = "| A | B |\n|---|---|\n| 1 | 2 |";
        const html = renderMarkdownAsHtml(md, {});
        expect(html).toContain("<table>");
        expect(html).toContain("<th>A</th>");
        expect(html).toContain("<td>1</td>");
    });

    it("should apply inline style theme", () => {
        const theme = { p: "color: red; font-size: 16px" };
        const html = renderMarkdownAsHtml("Hello", theme);
        expect(html).toContain('style="color: red; font-size: 16px"');
    });

    it("should apply multiple theme styles", () => {
        const theme = {
            h1: "color: blue; margin: 1em 0",
            p: "color: gray",
        };
        const html = renderMarkdownAsHtml("# Title\n\nContent", theme);
        expect(html).toContain('style="color: blue; margin: 1em 0"');
        expect(html).toContain('style="color: gray"');
    });

    it("should merge existing style with theme", () => {
        const theme = { strong: "color: red" };
        const html = renderMarkdownAsHtml("**text**", theme);
        expect(html).toContain("<strong");
        expect(html).toContain('style="color: red"');
    });

    it("should render code blocks", () => {
        const html = renderMarkdownAsHtml("```js\nconst x = 1;\n```", {});
        expect(html).toContain("<pre><code");
        expect(html).toContain("const x = 1;");
    });

    it("should render inline code", () => {
        const html = renderMarkdownAsHtml("Use `code` here", {});
        expect(html).toContain("<code>code</code>");
    });

    it("should render blockquotes", () => {
        const html = renderMarkdownAsHtml("> Quote", {});
        expect(html).toContain("<blockquote>");
        expect(html).toContain("Quote");
    });

    it("should render lists", () => {
        const html = renderMarkdownAsHtml("- item 1\n- item 2", {});
        expect(html).toContain("<ul>");
        expect(html).toContain("<li>item 1</li>");
        expect(html).toContain("<li>item 2</li>");
    });

    it("should render links", () => {
        const html = renderMarkdownAsHtml("[link](https://example.com)", {});
        expect(html).toContain('<a href="https://example.com">');
        expect(html).toContain("link");
    });

    it("should render images", () => {
        const html = renderMarkdownAsHtml("![alt](img.png)", {});
        expect(html).toContain('<img src="img.png" alt="alt"');
    });

    it("should render horizontal rules", () => {
        const html = renderMarkdownAsHtml("---", {});
        expect(html).toContain("<hr");
    });

    it("should render code block with language", () => {
        const html = renderMarkdownAsHtml("```ts\nconst y: number = 2;\n```", {});
        expect(html).toContain("const y: number = 2;");
    });

    it("should apply theme to table elements", () => {
        const theme = { th: "color: blue", td: "color: gray" };
        const md = "| H |\n| - |\n| V |";
        const html = renderMarkdownAsHtml(md, theme);
        expect(html).toContain('style="color: blue"');
        expect(html).toContain('style="color: gray"');
    });

    it("should render empty document", () => {
        const html = renderMarkdownAsHtml("", {});
        expect(html).toBe("");
    });
});
