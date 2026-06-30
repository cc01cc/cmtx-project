import { afterEach, describe, expect, it, vi } from "vitest";

describe("check-url command", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should handle single URL and output result", async () => {
        const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as never);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        const { handler } = await import("../../src/commands/analyze/check-url.js");

        await handler({
            url: "https://example.com/test",
            output: "json",
            timeout: 3000,
            strict: false,
            verbose: false,
            quiet: true,
        } as never);

        expect(logSpy).toHaveBeenCalled();
        const output = logSpy.mock.calls[0][0];
        const parsed = JSON.parse(output);
        expect(parsed.success).toBe(true);

        exitSpy.mockRestore();
        logSpy.mockRestore();
    });

    it("should exit with code 1 for invalid URL format", async () => {
        const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as never);
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        const { handler } = await import("../../src/commands/analyze/check-url.js");

        await handler({
            url: "not-a-valid-url",
            output: "json",
            timeout: 3000,
            strict: false,
            verbose: false,
            quiet: true,
        } as never);

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errorSpy).toHaveBeenCalled();

        exitSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it("should exit with code 1 for empty URL", async () => {
        const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as never);
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        const { handler } = await import("../../src/commands/analyze/check-url.js");

        await handler({
            url: "",
            output: "json",
            timeout: 3000,
            strict: false,
            verbose: false,
            quiet: true,
        } as never);

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errorSpy).toHaveBeenCalled();

        exitSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it("should support output formats: json, table, plain", async () => {
        const { handler } = await import("../../src/commands/analyze/check-url.js");

        for (const output of ["json", "table", "plain"] as const) {
            const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {}) as never);
            const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

            await handler({
                url: "https://example.com/test",
                output,
                timeout: 3000,
                strict: false,
                verbose: false,
                quiet: true,
            } as never);

            expect(logSpy).toHaveBeenCalled();
            exitSpy.mockRestore();
            logSpy.mockRestore();
        }
    });
});
