import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handler as uploadHandler } from "../../../src/commands/image/upload.js";
import { FakeClipboardReader, getClipboardReader, setClipboardReader } from "../../../src/clipboard-reader.js";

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

describe("image upload — new modes", () => {
    let testDir: string;

    beforeEach(async () => {
        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-upload-modes-"));
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await rm(testDir, { recursive: true, force: true });
    });

    it("should fail when --files is empty", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({ files: [], verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when --files path does not exist", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({ files: ["/nonexistent/image.png"], verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when --files and --from-clipboard are both specified", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({
                files: ["some.png"],
                fromClipboard: true,
                verbose: false,
            }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when no mode is specified (no filePath, --files, or --from-clipboard)", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({ verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when --target points to non-existent storage", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const configPath = join(testDir, "cmtx.config.yaml");
        await writeFile(
            configPath,
            "version: '1'\nstorages:\n  prod:\n    adapter: aliyun-oss\n    config:\n      accessKeyId: test\n      accessKeySecret: test\n      bucket: test\n",
            "utf-8",
        );

        await expect(
            uploadHandler({
                filePath: "/nonexistent/test.md",
                config: configPath,
                target: "nonexistent-storage",
                verbose: false,
            }),
        ).rejects.toThrow("process.exit");
    });

    it("should accept --files with valid paths but fail on provider (no config)", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        const testFile = join(testDir, "test.png");
        await writeFile(testFile, "fake-png-content");

        // Point to a nonexistent config to avoid picking up the real one
        const emptyConfig = join(testDir, "empty.yaml");
        await writeFile(emptyConfig, "version: '1'\n", "utf-8");

        await expect(
            uploadHandler({ files: [testFile], config: emptyConfig, verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should accept markdown mode with filePath only (backward compat)", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({ filePath: "/nonexistent/test.md", verbose: false }),
        ).rejects.toThrow("process.exit");
    });

    it("should fail when --files and filePath are both specified", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        await expect(
            uploadHandler({
                filePath: "/nonexistent/test.md",
                files: ["/nonexistent/img.png"],
                verbose: false,
            }),
        ).rejects.toThrow("process.exit");
    });
});

describe("ClipboardReader", () => {
    afterEach(() => {
        setClipboardReader(undefined);
    });

    it("FakeClipboardReader returns provided buffer", () => {
        const fakeImage = Buffer.from("fake-png-data");
        const reader = new FakeClipboardReader(fakeImage);
        expect(reader.readImage()).toBe(fakeImage);
        expect(reader.readImage().length).toBe(13);
    });

    it("FakeClipboardReader with empty buffer", () => {
        const reader = new FakeClipboardReader(Buffer.alloc(0));
        expect(reader.readImage().length).toBe(0);
    });

    it("setClipboardReader injects reader", () => {
        const fakeImage = Buffer.from("injected-test");
        setClipboardReader(new FakeClipboardReader(fakeImage));
        expect(getClipboardReader().readImage()).toBe(fakeImage);
    });

    it("setClipboardReader(undefined) resets to NativeClipboardReader", () => {
        setClipboardReader(undefined);
        expect(getClipboardReader().constructor.name).toBe("NativeClipboardReader");
    });
});
