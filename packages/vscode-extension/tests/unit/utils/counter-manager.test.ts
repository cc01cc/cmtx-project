import { join } from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockFs, mockFsPromises } = vi.hoisted(() => ({
    mockFs: {
        existsSync: vi.fn(),
    },
    mockFsPromises: {
        readFile: vi.fn(),
        writeFile: vi.fn(),
        mkdir: vi.fn(),
    },
}));

vi.mock("node:fs", () => mockFs);
vi.mock("node:fs/promises", () => mockFsPromises);

import { CounterManager } from "../../../src/utils/counter-manager";

describe("CounterManager", () => {
    let manager: CounterManager;

    beforeEach(() => {
        vi.clearAllMocks();
        mockFs.existsSync.mockReturnValue(true);
        mockFsPromises.readFile.mockResolvedValue(
            JSON.stringify({ counters: {}, lastUpdated: "2024-01-01T00:00:00.000Z" }),
        );
        mockFsPromises.writeFile.mockResolvedValue(undefined);
        mockFsPromises.mkdir.mockResolvedValue(undefined);
        manager = new CounterManager("/test/workspace");
    });

    describe("constructor", () => {
        it("should set dataPath to .cmtx/data.jsonc", () => {
            expect((manager as any).dataPath).toBe(join("/test/workspace", ".cmtx", "data.jsonc"));
        });
    });

    describe("incrementAndGet", () => {
        it("should increment from 0 to 1 by default", async () => {
            const result = await manager.incrementAndGet("pageViews");
            expect(result).toBe(1);
        });

        it("should increment by specified amount", async () => {
            mockFsPromises.readFile.mockResolvedValue(
                JSON.stringify({
                    counters: { pageViews: 5 },
                    lastUpdated: "2024-01-01T00:00:00.000Z",
                }),
            );
            const result = await manager.incrementAndGet("pageViews", 3);
            expect(result).toBe(8);
        });

        it("should persist incremented value", async () => {
            mockFsPromises.readFile.mockResolvedValue(
                JSON.stringify({
                    counters: { pageViews: 0 },
                    lastUpdated: "2024-01-01T00:00:00.000Z",
                }),
            );
            await manager.incrementAndGet("pageViews", 2);
            const writeCall = mockFsPromises.writeFile.mock.calls[0];
            const writtenData = JSON.parse(writeCall[1]);
            expect(writtenData.counters.pageViews).toBe(2);
        });

        it("should update lastUpdated on increment", async () => {
            await manager.incrementAndGet("test");
            const writeCall = mockFsPromises.writeFile.mock.calls[0];
            const writtenData = JSON.parse(writeCall[1]);
            expect(writtenData.lastUpdated).toBeDefined();
            expect(typeof writtenData.lastUpdated).toBe("string");
        });
    });

    describe("get", () => {
        it("should return 0 for nonexistent counter", async () => {
            const result = await manager.get("nonexistent");
            expect(result).toBe(0);
        });

        it("should return current counter value", async () => {
            mockFsPromises.readFile.mockResolvedValue(
                JSON.stringify({
                    counters: { downloads: 42 },
                    lastUpdated: "2024-01-01T00:00:00.000Z",
                }),
            );
            const result = await manager.get("downloads");
            expect(result).toBe(42);
        });
    });

    describe("set", () => {
        it("should set counter value", async () => {
            await manager.set("custom", 100);
            const writeCall = mockFsPromises.writeFile.mock.calls[0];
            const writtenData = JSON.parse(writeCall[1]);
            expect(writtenData.counters.custom).toBe(100);
        });

        it("should update lastUpdated on set", async () => {
            await manager.set("test", 1);
            const writeCall = mockFsPromises.writeFile.mock.calls[0];
            const writtenData = JSON.parse(writeCall[1]);
            expect(writtenData.lastUpdated).not.toBe("2024-01-01T00:00:00.000Z");
        });
    });

    describe("readData - format compatibility", () => {
        it("should handle new format with counters object", async () => {
            mockFsPromises.readFile.mockResolvedValue(
                JSON.stringify({
                    counters: { views: 10 },
                    lastUpdated: "2024-06-01T00:00:00.000Z",
                }),
            );
            const result = await manager.get("views");
            expect(result).toBe(10);
        });

        it("should handle legacy number format", async () => {
            mockFsPromises.readFile.mockResolvedValue("42");
            const result = await manager.get("global");
            expect(result).toBe(42);
        });

        it("should handle legacy object format without counters", async () => {
            mockFsPromises.readFile.mockResolvedValue(JSON.stringify({ global: 7 }));
            const result = await manager.get("global");
            expect(result).toBe(7);
        });

        it("should return empty counters on read error", async () => {
            mockFsPromises.readFile.mockRejectedValue(new Error("ENOENT"));
            const result = await manager.get("anything");
            expect(result).toBe(0);
        });

        it("should handle invalid JSON gracefully", async () => {
            mockFsPromises.readFile.mockResolvedValue("not json");
            const result = await manager.get("key");
            expect(result).toBe(0);
        });
    });

    describe("writeData", () => {
        it("should create directory if it does not exist", async () => {
            mockFs.existsSync.mockReturnValue(false);
            await manager.set("key", 1);
            expect(mockFsPromises.mkdir).toHaveBeenCalledWith(join("/test/workspace", ".cmtx"), {
                recursive: true,
            });
        });

        it("should not create directory if it exists", async () => {
            await manager.set("key", 1);
            expect(mockFsPromises.mkdir).not.toHaveBeenCalled();
        });
    });

    describe("lock mechanism", () => {
        it("should serialize concurrent operations", async () => {
            mockFsPromises.readFile
                .mockResolvedValueOnce(
                    JSON.stringify({
                        counters: { val: 0 },
                        lastUpdated: "2024-01-01T00:00:00.000Z",
                    }),
                )
                .mockResolvedValueOnce(
                    JSON.stringify({
                        counters: { val: 1 },
                        lastUpdated: "2024-01-01T00:00:00.000Z",
                    }),
                );

            const [r1, r2] = await Promise.all([
                manager.incrementAndGet("val"),
                manager.incrementAndGet("val"),
            ]);

            expect(r1).toBe(1);
            expect(r2).toBe(2);
            expect(mockFsPromises.writeFile).toHaveBeenCalledTimes(2);
        });

        it("should handle errors without breaking lock", async () => {
            mockFsPromises.readFile
                .mockRejectedValueOnce(new Error("read failed"))
                .mockResolvedValueOnce(
                    JSON.stringify({
                        counters: { val: 5 },
                        lastUpdated: "2024-01-01T00:00:00.000Z",
                    }),
                );

            const result = await manager.incrementAndGet("val");
            expect(result).toBe(1);

            const getResult = await manager.get("val");
            expect(getResult).toBe(5);
        });
    });
});
