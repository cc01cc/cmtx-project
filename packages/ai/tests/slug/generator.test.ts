import { describe, it, expect, vi } from "vitest";

vi.mock("../../src/providers/vercel-adapter.js", () => ({
    generateWithModel: vi.fn(),
}));

import { generateWithModel } from "../../src/providers/vercel-adapter.js";
import { generateSlug, SLUG_PROMPT_TEMPLATE } from "../../src/slug/generator.js";

const baseConfig = { provider: "deepseek" as const, model: "deepseek-chat", apiKey: "sk-test" };

describe("SLUG_PROMPT_TEMPLATE", () => {
    it("interpolates title correctly", () => {
        const result = SLUG_PROMPT_TEMPLATE.replace("{title}", "Hello World").replace(
            "{content}",
            "",
        );
        expect(result).toContain("Hello World");
    });

    it("interpolates content correctly", () => {
        const result = SLUG_PROMPT_TEMPLATE.replace("{title}", "Test").replace(
            "{content}",
            "Some content here",
        );
        expect(result).toContain("Some content here");
    });
});

describe("generateSlug", () => {
    it("returns trimmed slug on success", async () => {
        vi.mocked(generateWithModel).mockResolvedValueOnce("hello-world");

        const result = await generateSlug(baseConfig, "Hello World");

        expect(result).toBe("hello-world");
    });

    it("strips surrounding double quotes", async () => {
        vi.mocked(generateWithModel).mockResolvedValueOnce('"hello-world"');

        const result = await generateSlug(baseConfig, "Hello World");

        expect(result).toBe("hello-world");
    });

    it("strips surrounding single quotes", async () => {
        vi.mocked(generateWithModel).mockResolvedValueOnce("'hello-world'");

        const result = await generateSlug(baseConfig, "Hello World");

        expect(result).toBe("hello-world");
    });

    it("handles empty title gracefully", async () => {
        vi.mocked(generateWithModel).mockResolvedValueOnce("untitled");

        const result = await generateSlug(baseConfig, "");

        expect(result).toBe("untitled");
    });

    it("throws when generateWithModel rejects", async () => {
        vi.mocked(generateWithModel).mockRejectedValueOnce(new Error("Model unavailable"));

        await expect(generateSlug(baseConfig, "Hello")).rejects.toThrow("Model unavailable");
    });
});
