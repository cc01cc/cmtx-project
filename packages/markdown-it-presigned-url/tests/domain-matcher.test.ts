import { describe, expect, it, vi } from "vitest";
import { DomainMatcher } from "../src/utils/domain-matcher.js";

describe("DomainMatcher", () => {
    describe("matches", () => {
        it("should match exact domain", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://example.com/image.png")).toBe(true);
        });

        it("should reject different domain", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://other.com/image.png")).toBe(false);
        });

        it("should not match subdomain of configured domain (exact match)", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://sub.example.com/image.png")).toBe(false);
        });

        it("should match one of multiple domains", () => {
            const matcher = new DomainMatcher(["alpha.com", "beta.com", "gamma.com"]);
            expect(matcher.matches("https://beta.com/image.png")).toBe(true);
            expect(matcher.matches("https://alpha.com/image.png")).toBe(true);
            expect(matcher.matches("https://gamma.com/image.png")).toBe(true);
        });

        it("should reject domain not in the list", () => {
            const matcher = new DomainMatcher(["alpha.com", "beta.com"]);
            expect(matcher.matches("https://gamma.com/image.png")).toBe(false);
        });

        it("should return false for empty domain list", () => {
            const matcher = new DomainMatcher([]);
            expect(matcher.matches("https://example.com/image.png")).toBe(false);
        });

        it("should handle URL with port", () => {
            const matcher = new DomainMatcher(["localhost"]);
            expect(matcher.matches("https://localhost:3000/image.png")).toBe(true);
        });

        it("should handle URL with path and query parameters", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://example.com/path/to/image.png?w=800&h=600")).toBe(true);
        });

        it("should handle invalid URL gracefully and return false", () => {
            const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
            const matcher = new DomainMatcher(["example.com"], logger);
            expect(matcher.matches("not-a-valid-url")).toBe(false);
            expect(logger.warn).toHaveBeenCalled();
        });

        it("should handle empty string URL and return false", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("")).toBe(false);
        });

        it("should match both http and https protocols", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("http://example.com/image.png")).toBe(true);
            expect(matcher.matches("https://example.com/image.png")).toBe(true);
        });

        it("should handle URL with user info", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://user:pass@example.com/image.png")).toBe(true);
        });

        it("should handle URL with fragment", () => {
            const matcher = new DomainMatcher(["example.com"]);
            expect(matcher.matches("https://example.com/image.png#section")).toBe(true);
        });

        it("should log debug on match attempt", () => {
            const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
            const matcher = new DomainMatcher(["example.com"], logger);
            matcher.matches("https://example.com/img.png");
            expect(logger.debug).toHaveBeenCalled();
        });
    });

    describe("getDomains", () => {
        it("should return configured domains", () => {
            const matcher = new DomainMatcher(["a.com", "b.com"]);
            expect(matcher.getDomains()).toEqual(["a.com", "b.com"]);
        });

        it("should return empty array for no domains", () => {
            const matcher = new DomainMatcher([]);
            expect(matcher.getDomains()).toEqual([]);
        });

        it("should deduplicate domains", () => {
            const matcher = new DomainMatcher(["a.com", "a.com", "b.com"]);
            expect(matcher.getDomains()).toEqual(["a.com", "b.com"]);
        });
    });
});
