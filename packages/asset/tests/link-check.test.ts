/**
 * 链接可访问性检测单元测试
 */

import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    checkUrlExists,
    checkRemoteLinks,
    checkLocalLinks,
    extractLinks,
    checkLinks,
} from "../src/utils/link-check.js";

function createMockFetch(status: number, options?: { headers?: Record<string, string> }) {
    return vi.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        headers: new Map(Object.entries(options?.headers ?? {})),
    });
}

function createErrorFetch(message: string) {
    return vi.fn().mockRejectedValue(new Error(message));
}

describe("checkUrlExists", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should return exists=true for 200 response", async () => {
        const mockFetch = createMockFetch(200);
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(true);
        expect(result.statusCode).toBe(200);
        expect(result.error).toBeUndefined();
        expect(mockFetch).toHaveBeenCalledOnce();
        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.com/image.png",
            expect.objectContaining({ method: "HEAD" }),
        );
    });

    it("should return exists=true for 206 response", async () => {
        const mockFetch = createMockFetch(206);
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(true);
        expect(result.statusCode).toBe(206);
    });

    it("should return exists=false for 404 response", async () => {
        const mockFetch = createMockFetch(404);
        const result = await checkUrlExists("https://example.com/missing.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.statusCode).toBe(404);
    });

    it("should return exists=false for 500 response", async () => {
        const mockFetch = createMockFetch(500);
        const result = await checkUrlExists("https://example.com/error.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.statusCode).toBe(500);
    });

    it("should fallback to GET when HEAD returns 405", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) {
                return { ok: false, status: 405, headers: new Map() };
            }
            return { ok: true, status: 206, headers: new Map() };
        });

        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(true);
        expect(result.statusCode).toBe(206);
        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(mockFetch).toHaveBeenNthCalledWith(
            1,
            "https://example.com/image.png",
            expect.objectContaining({ method: "HEAD" }),
        );
        expect(mockFetch).toHaveBeenNthCalledWith(
            2,
            "https://example.com/image.png",
            expect.objectContaining({ method: "GET" }),
        );
    });

    it("should fallback to GET when HEAD returns 501", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) {
                return { ok: false, status: 501, headers: new Map() };
            }
            return { ok: false, status: 404, headers: new Map() };
        });

        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.statusCode).toBe(404);
        expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("should return error for network failure", async () => {
        const mockFetch = createErrorFetch("Network error");
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.error).toBe("Network error");
        expect(result.statusCode).toBeUndefined();
    });

    it("should return error for abort timeout", async () => {
        const mockFetch = vi.fn().mockImplementation(
            () =>
                new Promise((_, reject) => {
                    setTimeout(() => reject(new Error("Aborted")), 100);
                }),
        );

        const result = await checkUrlExists("https://example.com/slow.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            timeout: 10,
        });

        expect(result.exists).toBe(false);
        expect(result.error).toBeDefined();
    });

    it("should pass custom headers", async () => {
        const mockFetch = createMockFetch(200);
        await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            headers: { Authorization: "Bearer token123" },
        });

        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.com/image.png",
            expect.objectContaining({
                headers: { Authorization: "Bearer token123" },
            }),
        );
    });

    it("should use manual redirect when followRedirects is false", async () => {
        const mockFetch = createMockFetch(200);
        await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            followRedirects: false,
        });

        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.com/image.png",
            expect.objectContaining({ redirect: "manual" }),
        );
    });

    it("should use follow redirect by default", async () => {
        const mockFetch = createMockFetch(200);
        await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.com/image.png",
            expect.objectContaining({ redirect: "follow" }),
        );
    });
});

describe("checkRemoteLinks", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should check multiple URLs and return correct counts", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) return { ok: true, status: 200, headers: new Map() };
            if (callCount === 2) return { ok: false, status: 404, headers: new Map() };
            return { ok: true, status: 200, headers: new Map() };
        });

        const result = await checkRemoteLinks(
            ["https://example.com/a.png", "https://example.com/b.png", "https://example.com/c.png"],
            { fetch: mockFetch as unknown as typeof globalThis.fetch },
        );

        expect(result.total).toBe(3);
        expect(result.existsCount).toBe(2);
        expect(result.notExistsCount).toBe(1);
        expect(result.failedCount).toBe(0);
        expect(result.results).toHaveLength(3);
    });

    it("should count network errors as failures", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) return { ok: true, status: 200, headers: new Map() };
            throw new Error("Connection refused");
        });

        const result = await checkRemoteLinks(
            ["https://example.com/a.png", "https://example.com/b.png"],
            { fetch: mockFetch as unknown as typeof globalThis.fetch },
        );

        expect(result.total).toBe(2);
        expect(result.existsCount).toBe(1);
        expect(result.notExistsCount).toBe(0);
        expect(result.failedCount).toBe(1);
    });

    it("should include url in each result", async () => {
        const mockFetch = createMockFetch(200);
        const result = await checkRemoteLinks(
            ["https://example.com/a.png", "https://example.com/b.png"],
            { fetch: mockFetch as unknown as typeof globalThis.fetch },
        );

        expect(result.results[0].url).toBe("https://example.com/a.png");
        expect(result.results[1].url).toBe("https://example.com/b.png");
    });

    it("should handle empty array", async () => {
        const result = await checkRemoteLinks([]);

        expect(result.total).toBe(0);
        expect(result.existsCount).toBe(0);
        expect(result.notExistsCount).toBe(0);
        expect(result.failedCount).toBe(0);
        expect(result.results).toHaveLength(0);
    });

    it("should respect concurrency limit", async () => {
        let maxConcurrent = 0;
        let currentConcurrent = 0;

        const mockFetch = vi.fn().mockImplementation(async () => {
            currentConcurrent++;
            maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
            await new Promise((r) => setTimeout(r, 5));
            currentConcurrent--;
            return { ok: true, status: 200, headers: new Map() };
        });

        await checkRemoteLinks(
            ["https://example.com/1.png", "https://example.com/2.png", "https://example.com/3.png"],
            {
                fetch: mockFetch as unknown as typeof globalThis.fetch,
                concurrency: 1,
            },
        );

        expect(maxConcurrent).toBe(1);
    });

    it("should pass options to individual checks", async () => {
        const mockFetch = createMockFetch(200);
        await checkRemoteLinks(["https://example.com/a.png"], {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            timeout: 3000,
            headers: { "X-Custom": "value" },
        });

        expect(mockFetch).toHaveBeenCalledWith(
            "https://example.com/a.png",
            expect.objectContaining({
                method: "HEAD",
                headers: { "X-Custom": "value" },
            }),
        );
    });

    it("should throw early when continueOnError is false and a URL fails", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) {
                throw new Error("Connection refused");
            }
            return { ok: true, status: 200, headers: new Map() };
        });

        await expect(
            checkRemoteLinks(
                [
                    "https://example.com/fail.png",
                    "https://example.com/a.png",
                    "https://example.com/b.png",
                ],
                {
                    fetch: mockFetch as unknown as typeof globalThis.fetch,
                    concurrency: 1,
                    continueOnError: false,
                },
            ),
        ).rejects.toThrow("Connection refused");

        expect(callCount).toBe(1);
    });
});

describe("checkLocalLinks", () => {
    it("should check existing files", async () => {
        const baseDir = path.resolve(import.meta.dirname, "..");
        const result = await checkLocalLinks([path.resolve(baseDir, "package.json")], baseDir);

        expect(result.total).toBe(1);
        expect(result.existsCount).toBe(1);
        expect(result.missingCount).toBe(0);
        expect(result.results[0].exists).toBe(true);
    });

    it("should check missing files", async () => {
        const result = await checkLocalLinks(["./nonexistent-file-12345.md"], "/tmp");

        expect(result.total).toBe(1);
        expect(result.existsCount).toBe(0);
        expect(result.missingCount).toBe(1);
        expect(result.results[0].exists).toBe(false);
    });

    it("should resolve relative paths against baseDir", async () => {
        const baseDir = path.resolve(import.meta.dirname, "..");
        const result = await checkLocalLinks(["package.json"], baseDir);

        expect(result.results[0].absPath).toBe(path.resolve(baseDir, "package.json"));
        expect(result.results[0].exists).toBe(true);
    });

    it("should handle empty array", async () => {
        const result = await checkLocalLinks([], "/tmp");

        expect(result.total).toBe(0);
        expect(result.existsCount).toBe(0);
        expect(result.missingCount).toBe(0);
        expect(result.results).toHaveLength(0);
    });

    it("should resolve anchors in same document when resolveAnchors is true", async () => {
        const sourceText = "# Heading One\n\n## 2. 环境变量\n\n[link](#2-环境变量)";
        const result = await checkLocalLinks(["#2-环境变量"], "/tmp", {
            resolveAnchors: true,
            sourceText,
        });

        expect(result.total).toBe(1);
        expect(result.existsCount).toBe(1);
        expect(result.results[0].exists).toBe(true);
    });

    it("should report missing anchors in same document", async () => {
        const sourceText = "# Heading One\n";
        const result = await checkLocalLinks(["#missing-anchor"], "/tmp", {
            resolveAnchors: true,
            sourceText,
        });

        expect(result.total).toBe(1);
        expect(result.missingCount).toBe(1);
        expect(result.results[0].exists).toBe(false);
    });

    it("should resolve cross-file anchors when resolveAnchors is true", async () => {
        const baseDir = path.resolve(import.meta.dirname, "..");
        const sourceText = "# Test";
        const result = await checkLocalLinks(["README.md#cmtxasset"], baseDir, {
            resolveAnchors: true,
            sourceText,
        });

        expect(result.results[0].exists).toBe(true);
    });

    it("should report missing cross-file anchors", async () => {
        const baseDir = path.resolve(import.meta.dirname, "..");
        const result = await checkLocalLinks(["README.md#no-such-heading"], baseDir, {
            resolveAnchors: true,
            sourceText: "# Test",
        });

        expect(result.results[0].exists).toBe(false);
    });

    it("should fall back to projectRoot when baseDir resolution fails", async () => {
        const baseDir = path.resolve(import.meta.dirname, "..");
        const projectRoot = baseDir;
        const result = await checkLocalLinks(["package.json"], "/nonexistent/subdir", {
            projectRoot,
        });

        expect(result.results[0].exists).toBe(true);
        expect(result.results[0].absPath).toBe(path.resolve(projectRoot, "package.json"));
    });
});

describe("extractLinks", () => {
    it("should extract URL from Markdown image syntax", () => {
        const links = extractLinks("![alt](https://example.com/image.png)");
        expect(links.remote).toEqual(["https://example.com/image.png"]);
        expect(links.local).toEqual([]);
    });

    it("should extract URL from Markdown link syntax", () => {
        const links = extractLinks("[text](https://example.com/page)");
        expect(links.remote).toEqual(["https://example.com/page"]);
    });

    it("should extract URL from HTML img src", () => {
        const links = extractLinks('<img src="https://example.com/image.png">');
        expect(links.remote).toEqual(["https://example.com/image.png"]);
    });

    it("should extract URL from HTML a href", () => {
        const links = extractLinks('<a href="https://example.com/page">link</a>');
        expect(links.remote).toEqual(["https://example.com/page"]);
    });

    it("should extract URL from plain text", () => {
        const links = extractLinks("Visit https://example.com/path for more info");
        expect(links.remote).toEqual(["https://example.com/path"]);
    });

    it("should extract URLs from mixed formats", () => {
        const text = `
            ![logo](https://example.com/logo.png)
            <a href="https://example.com/docs">docs</a>
            Visit https://example.com/path
        `;
        const links = extractLinks(text);
        expect(links.remote).toEqual([
            "https://example.com/logo.png",
            "https://example.com/docs",
            "https://example.com/path",
        ]);
    });

    it("should deduplicate URLs by default", () => {
        const text = `
            ![first](https://example.com/image.png)
            [second](https://example.com/image.png)
        `;
        const links = extractLinks(text);
        expect(links.remote).toEqual(["https://example.com/image.png"]);
    });

    it("should not deduplicate when deduplicate is false", () => {
        const text = `
            ![first](https://example.com/image.png)
            [second](https://example.com/image.png)
        `;
        const links = extractLinks(text, { deduplicate: false });
        expect(links.remote).toEqual([
            "https://example.com/image.png",
            "https://example.com/image.png",
        ]);
    });

    it("should support custom pattern", () => {
        const links = extractLinks("file:///path/to/file.txt", {
            pattern: /file:\/\/[^\s)]+/g,
            includeLocal: true,
        });
        expect(links.local).toEqual(["file:///path/to/file.txt"]);
    });

    it("should return empty arrays for empty text", () => {
        const links = extractLinks("");
        expect(links.remote).toEqual([]);
        expect(links.local).toEqual([]);
    });

    it("should return empty arrays when no URLs found", () => {
        const links = extractLinks("This text has no URLs");
        expect(links.remote).toEqual([]);
        expect(links.local).toEqual([]);
    });

    it("should separate remote and local links when includeLocal is true", () => {
        const text = `
            ![remote](https://example.com/image.png)
            ![local](./images/local.png)
            ![local2](../assets/other.jpg)
        `;
        const links = extractLinks(text, { includeLocal: true });
        expect(links.remote).toEqual(["https://example.com/image.png"]);
        expect(links.local).toEqual(["./images/local.png", "../assets/other.jpg"]);
    });

    it("should exclude local links when includeLocal is false (default)", () => {
        const text = `
            ![remote](https://example.com/image.png)
            ![local](./images/local.png)
        `;
        const links = extractLinks(text);
        expect(links.remote).toEqual(["https://example.com/image.png"]);
        expect(links.local).toEqual([]);
    });

    it("should filter remote URLs by domain", () => {
        const text = `
            ![a](https://cdn.example.com/a.png)
            ![b](https://other.com/b.png)
            ![c](https://example.com/c.png)
        `;
        const links = extractLinks(text, { filterDomain: "example.com" });
        expect(links.remote).toEqual([
            "https://cdn.example.com/a.png",
            "https://example.com/c.png",
        ]);
    });

    it("should exclude trailing backtick from inline code URL", () => {
        const links = extractLinks("Check `https://example.com` for details");
        expect(links.remote).toEqual(["https://example.com"]);
    });
});

describe("checkLinks", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should extract and check remote URLs", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) return { ok: true, status: 200, headers: new Map() };
            return { ok: false, status: 404, headers: new Map() };
        });

        const text = `
            ![valid](https://example.com/valid.png)
            ![missing](https://example.com/missing.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.total).toBe(2);
        expect(result.remoteCount).toBe(2);
        expect(result.localCount).toBe(0);
        expect(result.remoteExistsCount).toBe(1);
        expect(result.remoteNotFoundCount).toBe(1);
    });

    it("should check local files when includeLocal is true", async () => {
        const mockFetch = createMockFetch(200);
        const text = `
            ![remote](https://example.com/img.png)
            ![local](./nonexistent-12345.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            includeLocal: true,
        });

        expect(result.remoteCount).toBe(1);
        expect(result.localCount).toBe(1);
        expect(result.localExistsCount).toBe(0);
        expect(result.localMissingCount).toBe(1);
    });

    it("should pass concurrency option to remote check", async () => {
        let maxConcurrent = 0;
        let currentConcurrent = 0;

        const mockFetch = vi.fn().mockImplementation(async () => {
            currentConcurrent++;
            maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
            await new Promise((r) => setTimeout(r, 5));
            currentConcurrent--;
            return { ok: true, status: 200, headers: new Map() };
        });

        const text = `
            ![a](https://example.com/a.png)
            ![b](https://example.com/b.png)
            ![c](https://example.com/c.png)
        `;
        await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            concurrency: 1,
        });

        expect(maxConcurrent).toBe(1);
    });

    it("should skip remote URLs when skipHttp is true", async () => {
        const mockFetch = createMockFetch(200);
        const text = `
            ![remote](https://example.com/img.png)
            ![local](./nonexistent-12345.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            includeLocal: true,
            skipHttp: true,
        });

        expect(mockFetch).not.toHaveBeenCalled();
        expect(result.remoteCount).toBe(0);
        expect(result.localCount).toBe(1);
        expect(result.total).toBe(1);
    });

    it("should skip local files when skipLocal is true", async () => {
        const mockFetch = createMockFetch(200);
        const text = `
            ![remote](https://example.com/img.png)
            ![local](./nonexistent-12345.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            includeLocal: true,
            skipLocal: true,
        });

        expect(mockFetch).toHaveBeenCalledOnce();
        expect(result.remoteCount).toBe(1);
        expect(result.localCount).toBe(0);
        expect(result.total).toBe(1);
    });

    it("should skip both remote and local when both skip flags are true", async () => {
        const mockFetch = createMockFetch(200);
        const text = `
            ![remote](https://example.com/img.png)
            ![local](./nonexistent-12345.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            includeLocal: true,
            skipHttp: true,
            skipLocal: true,
        });

        expect(mockFetch).not.toHaveBeenCalled();
        expect(result.remoteCount).toBe(0);
        expect(result.localCount).toBe(0);
        expect(result.total).toBe(0);
    });

    it("should let skipLocal override includeLocal", async () => {
        const mockFetch = createMockFetch(200);
        const text = `
            ![remote](https://example.com/img.png)
            ![local](./nonexistent-12345.png)
        `;
        const result = await checkLinks(text, "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
            includeLocal: true,
            skipLocal: true,
        });

        expect(result.localCount).toBe(0);
        expect(result.remoteCount).toBe(1);
    });
});

describe("PLAN-093 error cause & response visibility", () => {
    it("should include full cause chain in error message", async () => {
        const cause = new Error("connect ECONNREFUSED 1.2.3.4:443");
        const mockFetch = vi.fn().mockRejectedValue(new Error("fetch failed", { cause }));
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.error).toBe("fetch failed: connect ECONNREFUSED 1.2.3.4:443");
    });

    it("should flatten multi-level cause chain", async () => {
        const root = new Error("ENOTFOUND media.example.com");
        const mid = new Error("getaddrinfo", { cause: root });
        const mockFetch = vi.fn().mockRejectedValue(new Error("fetch failed", { cause: mid }));
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.error).toBe("fetch failed: getaddrinfo: ENOTFOUND media.example.com");
    });

    it("should survive cyclic cause references", async () => {
        const err = new Error("fetch failed") as Error & { cause?: unknown };
        err.cause = err;
        const mockFetch = vi.fn().mockRejectedValue(err);
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.error).toBe("fetch failed");
    });

    it("should handle non-Error thrown values", async () => {
        const mockFetch = vi.fn().mockRejectedValue("plain string failure");
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.error).toBe("plain string failure");
    });

    it("should expose responseHeaders from HTTP response", async () => {
        const mockFetch = createMockFetch(403, {
            headers: { "x-tengine-error": "denied by http_auto_ratelimit" },
        });
        const result = await checkUrlExists("https://media.example.com/img.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.statusCode).toBe(403);
        expect(result.responseHeaders?.["x-tengine-error"]).toBe("denied by http_auto_ratelimit");
    });

    it("should expose redirected and finalUrl", async () => {
        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            headers: new Map(),
            redirected: true,
            url: "https://cdn.example.com/final.png",
        });
        const result = await checkUrlExists("https://example.com/img.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.redirected).toBe(true);
        expect(result.finalUrl).toBe("https://cdn.example.com/final.png");
    });

    it("should not include responseHeaders on network error", async () => {
        const mockFetch = createErrorFetch("fetch failed");
        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.responseHeaders).toBeUndefined();
        expect(result.redirected).toBeUndefined();
    });

    it("should use an independent signal for the 405 GET fallback", async () => {
        const signals: AbortSignal[] = [];
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
            callCount++;
            signals.push(init?.signal as AbortSignal);
            if (callCount === 1) {
                return { ok: false, status: 405, headers: new Map() };
            }
            return { ok: true, status: 206, headers: new Map() };
        });

        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(true);
        expect(signals).toHaveLength(2);
        expect(signals[0]).not.toBe(signals[1]);
        expect(signals[1].aborted).toBe(false);
    });

    it("should format cause chain in GET fallback errors", async () => {
        let callCount = 0;
        const mockFetch = vi.fn().mockImplementation(async () => {
            callCount++;
            if (callCount === 1) {
                return { ok: false, status: 501, headers: new Map() };
            }
            throw new Error("fetch failed", { cause: new Error("read ECONNRESET") });
        });

        const result = await checkUrlExists("https://example.com/image.png", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        expect(result.exists).toBe(false);
        expect(result.error).toBe("fetch failed: read ECONNRESET");
    });

    it("should propagate new fields through checkRemoteLinks", async () => {
        const mockFetch = createMockFetch(403, {
            headers: { "x-tengine-error": "denied by http_auto_ratelimit" },
        });
        const result = await checkRemoteLinks(["https://media.example.com/img.png"], {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        const entry = result.results[0];
        expect(entry.responseHeaders?.["x-tengine-error"]).toBe("denied by http_auto_ratelimit");
        expect(entry.statusCode).toBe(403);
    });

    it("should propagate new fields through checkLinks", async () => {
        const mockFetch = createMockFetch(403, {
            headers: { "x-tengine-error": "denied by http_auto_ratelimit" },
        });
        const result = await checkLinks("![img](https://media.example.com/img.png)", "/tmp", {
            fetch: mockFetch as unknown as typeof globalThis.fetch,
        });

        const entry = result.results[0];
        expect(entry.type).toBe("remote");
        expect(entry.responseHeaders?.["x-tengine-error"]).toBe("denied by http_auto_ratelimit");
    });
});

export {};
