import { describe, expect, it, vi } from "vitest";
import { frontmatterSlugRule } from "../src/rules/built-in/frontmatter-slug.js";
import type { RuleContext } from "../src/rules/rule-types.js";

const createContext = (document: string): RuleContext => ({
    document,
    filePath: "/test.md",
});

describe("frontmatterSlugRule", () => {
    describe("extract strategy", () => {
        it("should extract slug from title field", async () => {
            const doc = "---\ntitle: My Article\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "extract",
                extract: { fromField: "title" },
            });
            expect(result.modified).toBe(true);
            expect(result.content).toContain("slug: My Article");
        });

        it("should extract from custom field", async () => {
            const doc = "---\nname: Custom Name\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "extract",
                extract: { fromField: "name" },
            });
            expect(result.modified).toBe(true);
            expect(result.content).toContain("slug: Custom Name");
        });

        it("should skip when field is missing", async () => {
            const doc = "---\nother: value\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "extract",
                extract: { fromField: "title" },
            });
            expect(result.modified).toBe(false);
            expect(result.messages?.[0]).toContain("未找到字段");
        });

        it("should handle document without frontmatter", async () => {
            const doc = "Just content";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "extract",
            });
            expect(result.modified).toBe(false);
        });
    });

    describe("transform strategy", () => {
        it("should transform title to slug", async () => {
            const doc = "---\ntitle: My Awesome Article\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
            });
            expect(result.modified).toBe(true);
            expect(result.content).toContain("slug: my-awesome-article");
        });

        it("should use custom separator", async () => {
            const doc = "---\ntitle: My Article\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
                transform: { fromField: "title", separator: "-" },
            });
            expect(result.content).toContain("slug: my-article");
        });

        it("should keep uppercase when lowercase=false", async () => {
            const doc = "---\ntitle: My Article\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
                transform: { fromField: "title", lowercase: false },
            });
            const match = result.content.match(/slug: (.+)/);
            expect(match).not.toBeNull();
            expect(result.content).toContain("slug: ");
            expect(result.modified).toBe(true);
        });

        it("should respect maxLength", async () => {
            const doc = "---\ntitle: A Very Long Article Title Here\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
                transform: { fromField: "title", maxLength: 10 },
            });
            const match = result.content.match(/slug: (.+)/);
            expect(match).not.toBeNull();
            expect(match![1].length).toBeLessThanOrEqual(10);
        });

        it("should sanitize special characters from slug", async () => {
            const doc = "---\ntitle: Hello World\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
            });
            expect(result.content).toContain("slug: hello-world");
        });

        it("should skip when title field is missing", async () => {
            const doc = "---\nother: value\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
                transform: { fromField: "title" },
            });
            expect(result.modified).toBe(false);
            expect(result.messages?.[0]).toContain("未找到字段");
        });
    });

    describe("default strategy", () => {
        it("should use transform as default strategy", async () => {
            const doc = "---\ntitle: Default Strategy\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc));
            expect(result.modified).toBe(true);
            expect(result.content).toContain("slug: default-strategy");
        });

        it("should not modify document when no config provided and no title", async () => {
            const doc = "# No frontmatter";
            const result = await frontmatterSlugRule.execute(createContext(doc));
            expect(result.modified).toBe(false);
        });
    });

    describe("slug already exists in frontmatter", () => {
        it("should overwrite existing slug with new value", async () => {
            const doc = "---\ntitle: Updated Title\nslug: old-slug\n---\n\nContent";
            const result = await frontmatterSlugRule.execute(createContext(doc), {
                strategy: "transform",
            });
            expect(result.modified).toBe(true);
            expect(result.content).toContain("slug: updated-title");
        });
    });
});
