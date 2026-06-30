import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler as publishHandler } from "../../src/commands/publish.js";

describe("publish command", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-publish-"));
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await rm(testDir, { recursive: true, force: true });
    });

    it("should report no files when input matches nothing", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await publishHandler({
            input: "*.cmtx_nonexistent_ext",
            toDir: join(testDir, "out"),
            preset: "publish",
            dryRun: true,
            verbose: false,
            force: false,
        });

        const text = logSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(text).toContain("No .md files found");
        logSpy.mockRestore();
    });

    it("should report errors for file with missing required frontmatter", async () => {
        const filePath = join(testDir, "no-fm.md");
        await writeFile(filePath, "# No frontmatter\ncontent", "utf-8");

        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        await publishHandler({
            input: filePath,
            toDir: join(testDir, "out"),
            preset: "publish",
            dryRun: true,
            verbose: false,
            force: false,
        });

        const output = errorSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("Done with errors");
        expect(output).toContain("no-fm.md");
        expect(output).toContain("fm-validate");
        errorSpy.mockRestore();
    });

    it("should report errors for multiple files in a directory", async () => {
        await writeFile(join(testDir, "a.md"), "# A\nno frontmatter", "utf-8");
        await writeFile(join(testDir, "b.md"), "# B\nno frontmatter", "utf-8");

        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        await publishHandler({
            input: testDir,
            toDir: join(testDir, "out"),
            preset: "publish",
            dryRun: true,
            verbose: false,
            force: false,
        });

        const output = errorSpy.mock.calls.map((c) => String(c[0])).join(" ");
        expect(output).toContain("Done with errors");
        expect(output).toContain("0 succeeded");
        expect(output).toContain("2 failed");
        errorSpy.mockRestore();
    });

    it("should load default publish steps when no config.yaml exists", async () => {
        const filePath = join(testDir, "no-config.md");
        await writeFile(filePath, "# Test\ncontent", "utf-8");

        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        await publishHandler({
            input: filePath,
            toDir: join(testDir, "out"),
            preset: "publish",
            dryRun: true,
            verbose: false,
            force: false,
        });

        expect(errorSpy).toHaveBeenCalled();
        const output = errorSpy.mock.calls.map((c) => String(c[0])).join(" ");
        // Default steps include fm-validate which requires id field
        expect(output).toContain("fm-validate");
        errorSpy.mockRestore();
    });
});
