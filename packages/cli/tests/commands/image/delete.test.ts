import { afterEach, describe, expect, it, vi } from "vitest";
import { handler as deleteHandler } from "../../../src/commands/image/delete.js";

describe("image delete command", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should output dry-run warnings without deleting", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await deleteHandler({
            imagePath: ["/nonexistent/image.png"],
            dryRun: true,
            yes: true,
            verbose: false,
            force: false,
            removeReferences: false,
            strategy: "trash",
        });

        expect(logSpy).toHaveBeenCalled();
        const allOutput = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(allOutput).toContain("DRY-RUN");
        expect(allOutput).toContain("image.png");
        logSpy.mockRestore();
    });

    it("should handle multiple image paths in dry-run mode", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await deleteHandler({
            imagePath: ["/path/a.png", "/path/b.png", "/path/c.png"],
            dryRun: true,
            yes: true,
            verbose: false,
            force: false,
            removeReferences: false,
            strategy: "trash",
        });

        const allOutput = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(allOutput).toContain("a.png");
        expect(allOutput).toContain("b.png");
        expect(allOutput).toContain("c.png");
        expect(allOutput).toContain("DRY-RUN");
        logSpy.mockRestore();
    });

    it("should report no files deleted when all are dry-run", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await deleteHandler({
            imagePath: ["/nonexistent/img.png"],
            dryRun: true,
            yes: true,
            verbose: false,
            force: false,
            removeReferences: false,
            strategy: "trash",
        });

        const allOutput = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(allOutput).toContain("没有文件被删除");
        logSpy.mockRestore();
    });
});
