import { describe, expect, it } from "vitest";
import {
    markdownToPayload,
    payloadToMarkdown,
    suggestSlug,
    titleOfPayload,
} from "../../../src/remote/markdown";

describe("remote/markdown：payload ↔ markdown 双向转换", () => {
    it("payload → markdown：非 body 字段进 frontmatter，body 为正文", () => {
        const md = payloadToMarkdown({
            title: "测试文章",
            tags: ["a", "b"],
            visibility: "public",
            body: "正文第一行\n第二行",
        });
        expect(md).toContain("title: 测试文章");
        expect(md).toContain("visibility: public");
        expect(md).toContain("- a");
        expect(md).toContain("正文第一行\n第二行");
        expect(md.startsWith("---")).toBe(true);
    });

    it("markdown → payload：frontmatter 展开 + body 提取", () => {
        const payload = markdownToPayload("---\ntitle: 你好\ntags:\n  - x\n---\n正文内容\n");
        expect(payload.title).toBe("你好");
        expect(payload.tags).toEqual(["x"]);
        expect(payload.body).toBe("正文内容\n");
    });

    it("roundtrip：payload → markdown → payload 字段保持", () => {
        const original = { title: "Roundtrip", categories: ["tech"], body: "内容\n第二行" };
        const roundtripped = markdownToPayload(payloadToMarkdown(original));
        expect(roundtripped.title).toBe("Roundtrip");
        expect(roundtripped.categories).toEqual(["tech"]);
        expect(String(roundtripped.body)).toContain("内容\n第二行");
    });

    it("无 frontmatter 的纯正文：payload 仅含 body", () => {
        const payload = markdownToPayload("纯正文，无 frontmatter");
        expect(payload).toEqual({ body: "纯正文，无 frontmatter" });
    });

    it("payload 无 body：输出仅 frontmatter", () => {
        const md = payloadToMarkdown({ title: "仅标题" });
        expect(md).toContain("title: 仅标题");
    });

    it("payload 全空：输出空串（不产生空 frontmatter 块）", () => {
        expect(payloadToMarkdown({})).toBe("");
    });

    it("正文尾部多余空行规范化（防 etag 抖动）", () => {
        const payload = markdownToPayload("---\ntitle: t\n---\n正文\n\n\n\n");
        expect(String(payload.body).endsWith("\n\n\n")).toBe(false);
    });
});

describe("remote/markdown：辅助函数", () => {
    it("titleOfPayload：有 title 用之，缺省 fallback", () => {
        expect(titleOfPayload({ title: "标题" }, "fb")).toBe("标题");
        expect(titleOfPayload({}, "fb")).toBe("fb");
        expect(titleOfPayload(undefined, "fb")).toBe("fb");
        expect(titleOfPayload({ title: "  " }, "fb")).toBe("fb");
    });

    it("suggestSlug：ASCII 标题转 slug", () => {
        expect(suggestSlug("Hello World! 2026")).toBe("hello-world-2026");
        expect(suggestSlug("  --Multiple   Spaces-- ")).toBe("multiple-spaces");
    });

    it("suggestSlug：纯中文标题返回空串（交由用户输入）", () => {
        expect(suggestSlug("中文标题")).toBe("");
    });
});
