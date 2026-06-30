import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import yargs from "yargs";
import { builder, command, description, handler } from "../../src/commands/config.js";

const { mockGenerateDefaultConfig, mockWriteFileContent } = vi.hoisted(() => ({
    mockGenerateDefaultConfig: vi.fn(),
    mockWriteFileContent: vi.fn(),
}));

vi.mock("@cmtx/asset/config", () => ({
    generateDefaultConfig: mockGenerateDefaultConfig,
}));

vi.mock("@cmtx/asset/file", () => {
    return {
        FileService: class {
            writeFileContent = mockWriteFileContent;
        },
    };
});

describe("config command", () => {
    let testDir: string;

    beforeEach(() => {
        testDir = "";
        mockGenerateDefaultConfig.mockReset();
        mockWriteFileContent.mockReset();
        mockGenerateDefaultConfig.mockReturnValue("# Default CMTX Config\nversion: '1'\n");
        mockWriteFileContent.mockResolvedValue(undefined);
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        if (testDir) {
            await rm(testDir, { recursive: true, force: true });
        }
    });

    it("should export command/describe/builder/handler", () => {
        expect(command).toBe("config <action>");
        expect(description).toBe("配置文件管理（使用 @cmtx/asset/config）");
        expect(typeof builder).toBe("function");
        expect(typeof handler).toBe("function");
    });

    it("builder should invoke yargs methods", () => {
        const y = yargs([]);
        const result = builder(y as never);
        expect(result).toBe(y);
    });

    it("should create config file with init action", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-config-init-"));
        const configPath = join(testDir, "cmtx.config.yaml");
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({
            action: "init",
            outputFile: configPath,
            force: false,
            verbose: false,
        } as never);

        expect(mockGenerateDefaultConfig).toHaveBeenCalled();
        expect(mockWriteFileContent).toHaveBeenCalledWith(
            configPath,
            expect.stringContaining("# Default CMTX Config"),
        );
        expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("配置文件已创建"));
        logSpy.mockRestore();
    });

    it("should show default config with show action", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        await handler({
            action: "show",
            verbose: false,
        } as never);

        expect(mockGenerateDefaultConfig).toHaveBeenCalled();
        expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("# Default CMTX Config"));
        logSpy.mockRestore();
    });

    it("should throw error when init with existing file and no force", async () => {
        vi.spyOn(process, "exit").mockImplementation((() => {
            throw new Error("process.exit");
        }) as never);

        testDir = await mkdtemp(join(tmpdir(), "cmtx-cli-config-exist-"));
        const existingPath = join(testDir, "cmtx.config.yaml");
        await writeFile(existingPath, "existing", "utf-8");

        await expect(
            handler({
                action: "init",
                outputFile: existingPath,
                force: false,
                verbose: false,
            } as never),
        ).rejects.toThrow("process.exit");
    });
});
