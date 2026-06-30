import { describe, expect, it } from "vitest";
import { formatLinksResult, truncateUrl } from "../src/utils/formatter.js";
import type { CheckLinksResult } from "@cmtx/asset";

function makeResult(overrides: Partial<CheckLinksResult> = {}): CheckLinksResult {
    return {
        total: 0,
        remoteCount: 0,
        localCount: 0,
        remoteExistsCount: 0,
        remoteNotFoundCount: 0,
        remoteFailedCount: 0,
        localExistsCount: 0,
        localMissingCount: 0,
        results: [],
        ...overrides,
    };
}

describe("truncateUrl", () => {
    it("should not truncate short URLs", () => {
        expect(truncateUrl("https://example.com/img.png")).toBe("https://example.com/img.png");
    });

    it("should truncate long URLs with ellipsis", () => {
        const long = "https://example.com/very/long/path/to/image.png?query=value&other=thing";
        const result = truncateUrl(long, 40);
        expect(result.length).toBe(40);
        expect(result).toContain("...");
    });

    it("should use default max length of 60", () => {
        const url = "a".repeat(100);
        const result = truncateUrl(url);
        expect(result.length).toBe(60);
    });

    it("should handle empty string", () => {
        expect(truncateUrl("")).toBe("");
    });

    it("should handle URL exactly at max length", () => {
        const url = "a".repeat(60);
        expect(truncateUrl(url, 60)).toBe(url);
    });
});

describe("formatLinksResult", () => {
    it("should format as JSON", () => {
        const result = makeResult({
            total: 2,
            remoteCount: 2,
            remoteExistsCount: 1,
            remoteNotFoundCount: 1,
            results: [
                {
                    url: "https://example.com/ok.png",
                    type: "remote",
                    exists: true,
                    statusCode: 200,
                },
                {
                    url: "https://example.com/missing.png",
                    type: "remote",
                    exists: false,
                    statusCode: 404,
                },
            ],
        });

        const output = formatLinksResult(result, "json");
        const parsed = JSON.parse(output);
        expect(parsed.success).toBe(true);
        expect(parsed.summary.remote).toBe(2);
        expect(parsed.summary.remoteExists).toBe(1);
        expect(parsed.results).toHaveLength(2);
    });

    it("should format as table", () => {
        const result = makeResult({
            total: 2,
            remoteCount: 1,
            localCount: 1,
            remoteExistsCount: 1,
            localMissingCount: 1,
            results: [
                {
                    url: "https://example.com/ok.png",
                    type: "remote",
                    exists: true,
                    statusCode: 200,
                },
                { url: "./missing.png", type: "local", exists: false, absPath: "/tmp/missing.png" },
            ],
        });

        const output = formatLinksResult(result, "table");
        expect(output).toContain("Link Check Result");
        expect(output).toContain("remote");
        expect(output).toContain("local");
        expect(output).toContain("Summary:");
    });

    it("should format as plain", () => {
        const result = makeResult({
            total: 2,
            remoteCount: 1,
            localCount: 1,
            remoteExistsCount: 1,
            localMissingCount: 1,
            results: [
                {
                    url: "https://example.com/ok.png",
                    type: "remote",
                    exists: true,
                    statusCode: 200,
                },
                { url: "./missing.png", type: "local", exists: false, absPath: "/tmp/missing.png" },
            ],
        });

        const output = formatLinksResult(result, "plain");
        expect(output).toContain("[LINK CHECK]");
        expect(output).toContain("https://example.com/ok.png");
        expect(output).toContain("./missing.png");
    });

    it("should handle empty results", () => {
        const result = makeResult();
        const output = formatLinksResult(result, "table");
        expect(output).toContain("Link Check Result");
    });

    it("should include failed count in summary", () => {
        const result = makeResult({
            total: 1,
            remoteCount: 1,
            remoteFailedCount: 1,
            results: [
                {
                    url: "https://example.com/error.png",
                    type: "remote",
                    exists: false,
                    error: "Network error",
                },
            ],
        });

        const output = formatLinksResult(result, "table");
        expect(output).toContain("1 failed");
    });

    it("should truncate long URLs in table format", () => {
        const longUrl = "https://example.com/" + "a".repeat(100);
        const result = makeResult({
            total: 1,
            remoteCount: 1,
            remoteExistsCount: 1,
            results: [{ url: longUrl, type: "remote", exists: true, statusCode: 200 }],
        });

        const output = formatLinksResult(result, "table");
        expect(output).toContain("...");
    });
});
