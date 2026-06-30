import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_DIR = join(tmpdir(), "cmtx-cli-links-");

interface MockStdin extends Readable {
    isTTY?: boolean;
    setEncoding(encoding: string): this;
}

function mockProcessExit() {
    return vi.spyOn(process, "exit").mockImplementation((() => {}) as never);
}

function mockConsoleLog() {
    return vi.spyOn(console, "log").mockImplementation(() => {});
}

function mockConsoleError() {
    return vi.spyOn(console, "error").mockImplementation(() => {});
}

function createMockFetch() {
    return vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Map(),
    });
}

let fetchSpy: ReturnType<typeof createMockFetch>;

describe("links command", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(TEST_DIR);
        fetchSpy = createMockFetch();
        vi.stubGlobal("fetch", fetchSpy);
    });

    afterEach(async () => {
        await rm(testDir, { recursive: true, force: true });
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("should detect links from a markdown file", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(
            filePath,
            "![img](https://example.com/image.png)\n[link](https://example.com/page)\n",
            "utf-8",
        );

        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        await handler({
            filePath,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            "include-local": false,
            "filter-domain": undefined,
            strict: false,
            verbose: false,
            quiet: true,
        } as never);

        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.success).toBe(true);
        expect(parsed.summary.remote).toBe(2);

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should detect local file paths when include-local is true", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(
            filePath,
            "![local](./missing.png)\n![remote](https://example.com/img.png)\n",
            "utf-8",
        );

        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        await handler({
            filePath,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            "include-local": true,
            "filter-domain": undefined,
            strict: false,
            verbose: false,
            quiet: true,
        } as never);

        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.summary.local).toBe(1);
        expect(parsed.summary.remote).toBe(1);

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should exit with code 1 in strict mode when links fail", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(filePath, "![local](./nonexistent-file-12345.png)\n", "utf-8");

        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        await handler({
            filePath,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            "include-local": true,
            "filter-domain": undefined,
            strict: true,
            verbose: false,
            quiet: true,
        } as never);

        expect(exitSpy).toHaveBeenCalledWith(1);

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should pass filter-domain option through to checkLinks", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(
            filePath,
            "https://example.com/a.png https://other.com/b.png https://cdn.example.com/c.png\n",
            "utf-8",
        );

        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        await handler({
            filePath,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            "filter-domain": "example.com",
            verbose: false,
            quiet: true,
        } as never);

        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.summary.remote).toBe(2);

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should read from stdin when --stdin is set with pipe", async () => {
        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        const originalStdin = process.stdin;
        const mockStdin = new Readable({ read() {} }) as MockStdin;
        mockStdin.setEncoding = vi.fn().mockReturnThis();
        mockStdin.isTTY = undefined;
        Object.defineProperty(process, "stdin", {
            value: mockStdin,
            writable: true,
            configurable: true,
        });

        setTimeout(() => {
            mockStdin.push("https://example.com/test");
            mockStdin.push(null);
        }, 0);

        await handler({
            stdin: true,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            verbose: false,
            quiet: true,
        } as never);

        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.success).toBe(true);

        Object.defineProperty(process, "stdin", {
            value: originalStdin,
            configurable: true,
        });
        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should exit with code 1 when --stdin is set but no pipe (TTY)", async () => {
        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("PROCESS_EXIT_1");
        }) as never);
        const errorSpy = mockConsoleError();

        const originalStdin = process.stdin;
        const mockStdin = new Readable({ read() {} }) as MockStdin;
        mockStdin.setEncoding = vi.fn().mockReturnThis();
        mockStdin.isTTY = true;
        Object.defineProperty(process, "stdin", {
            value: mockStdin,
            writable: true,
            configurable: true,
        });

        await expect(
            handler({
                stdin: true,
                verbose: false,
                quiet: true,
            } as never),
        ).rejects.toThrow("PROCESS_EXIT_1");

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errorSpy).toHaveBeenCalled();

        Object.defineProperty(process, "stdin", {
            value: originalStdin,
            configurable: true,
        });
        exitSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it("should exit with code 1 when no filePath and no --stdin", async () => {
        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const errorSpy = mockConsoleError();

        await handler({
            verbose: false,
            quiet: true,
        } as never);

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errorSpy).toHaveBeenCalled();

        exitSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it("should exit with code 1 for invalid file path", async () => {
        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const errorSpy = mockConsoleError();

        await handler({
            filePath: "/nonexistent/path/file.md",
            verbose: false,
            quiet: true,
        } as never);

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errorSpy).toHaveBeenCalled();

        exitSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it("should support output formats: json, table, plain", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(filePath, "https://example.com/img.png\n", "utf-8");

        const { handler } = await import("../../src/commands/analyze/links.js");

        for (const output of ["json", "table", "plain"] as const) {
            const exitSpy = mockProcessExit();
            const logSpy = mockConsoleLog();

            await handler({
                filePath,
                output,
                concurrency: 1,
                timeout: 3000,
                verbose: false,
                quiet: true,
            } as never);

            expect(logSpy).toHaveBeenCalled();
            exitSpy.mockRestore();
            logSpy.mockRestore();
        }
    });

    it("should filter URLs by domain with filter-domain option", async () => {
        const filePath = join(testDir, "doc.md");
        await writeFile(
            filePath,
            "https://example.com/a.png https://other.com/b.png https://cdn.example.com/c.png\n",
            "utf-8",
        );

        const { handler } = await import("../../src/commands/analyze/links.js");

        const exitSpy = mockProcessExit();
        const logSpy = mockConsoleLog();

        await handler({
            filePath,
            output: "json",
            concurrency: 1,
            timeout: 3000,
            "filter-domain": "example.com",
            verbose: false,
            quiet: true,
        } as never);

        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.summary.remote).toBe(2);
        // 只应包含 example.com 和 cdn.example.com 的 URL

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });
});
