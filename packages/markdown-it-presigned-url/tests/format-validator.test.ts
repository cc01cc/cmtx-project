import { describe, expect, it } from "vitest";
import { FormatValidator } from "../src/utils/format-validator.js";

describe("FormatValidator", () => {
    describe("imageFormat: 'all'", () => {
        it("shouldProcessMarkdown returns true", () => {
            const validator = new FormatValidator("all");
            expect(validator.shouldProcessMarkdown()).toBe(true);
        });

        it("shouldProcessHtml returns true", () => {
            const validator = new FormatValidator("all");
            expect(validator.shouldProcessHtml()).toBe(true);
        });
    });

    describe("imageFormat: 'html'", () => {
        it("shouldProcessHtml returns true", () => {
            const validator = new FormatValidator("html");
            expect(validator.shouldProcessHtml()).toBe(true);
        });

        it("shouldProcessMarkdown returns false", () => {
            const validator = new FormatValidator("html");
            expect(validator.shouldProcessMarkdown()).toBe(false);
        });
    });

    describe("imageFormat: 'markdown'", () => {
        it("shouldProcessMarkdown returns true", () => {
            const validator = new FormatValidator("markdown");
            expect(validator.shouldProcessMarkdown()).toBe(true);
        });

        it("shouldProcessHtml returns false", () => {
            const validator = new FormatValidator("markdown");
            expect(validator.shouldProcessHtml()).toBe(false);
        });
    });
});
