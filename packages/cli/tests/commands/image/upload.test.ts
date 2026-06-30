import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler as uploadHandler } from "../../../src/commands/image/upload.js";

describe("image upload command", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-upload-"));
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await rm(testDir, { recursive: true, force: true });
    });

    it("should fail when no config and no provider given", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({ filePath: "/nonexistent/test.md", verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when config file not found and no provider given", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({
                filePath: "/nonexistent/test.md",
                config: join(testDir, "nonexistent.yaml"),
                verbose: false,
            }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when config file has no storage section and no provider", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const configPath = join(testDir, "cmtx.config.yaml");
        await writeFile(configPath, "version: '1'\nrules: {}", "utf-8");

        await expect(
            uploadHandler({
                filePath: "/nonexistent/test.md",
                config: configPath,
                verbose: false,
            }),
        ).rejects.toThrow("process.exit");
    });

    it("should log error to console on failure", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);
        const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        await expect(
            uploadHandler({ filePath: "/nonexistent/test.md", verbose: false }),
        ).rejects.toThrow();

        expect(consoleSpy).toHaveBeenCalled();
        consoleSpy.mockRestore();
    });
});
