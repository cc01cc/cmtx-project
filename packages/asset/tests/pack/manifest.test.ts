import { describe, expect, it, afterEach } from "vitest";
import {
    generateManifest,
    parseManifest,
    serializeManifest,
    guessMime,
    computeSha256,
} from "../../src/pack/manifest.js";
import type { Manifest, ManifestEntry } from "../../src/pack/types.js";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("manifest", () => {
    const sampleEntry: ManifestEntry = {
        path: "./asset/img.png",
        originalPath: "./img.png",
        hash: "sha256:abcdef1234567890",
        size: 1024,
        mime: "image/png",
    };

    const sampleManifest: Manifest = {
        version: "v1",
        main: "index.md",
        createdAt: "2026-06-27T08:00:00.000Z",
        assets: [sampleEntry],
    };

    describe("generateManifest", () => {
        it("should create manifest with v1 version", () => {
            const result = generateManifest("index.md", [sampleEntry]);
            expect(result.version).toBe("v1");
            expect(result.main).toBe("index.md");
            expect(result.assets).toHaveLength(1);
            expect(result.createdAt).toBeTruthy();
        });

        it("should handle empty assets", () => {
            const result = generateManifest("index.md", []);
            expect(result.assets).toHaveLength(0);
        });
    });

    describe("serializeManifest + parseManifest roundtrip", () => {
        it("should roundtrip correctly", () => {
            const yaml = serializeManifest(sampleManifest);
            expect(yaml).toContain("version: v1");
            expect(yaml).toContain("main: index.md");
            expect(yaml).toContain("original_path: ./img.png");

            const parsed = parseManifest(yaml);
            expect(parsed.version).toBe("v1");
            expect(parsed.main).toBe("index.md");
            expect(parsed.assets).toHaveLength(1);
            expect(parsed.assets[0].originalPath).toBe("./img.png");
            expect(parsed.assets[0].hash).toBe("sha256:abcdef1234567890");
            expect(parsed.assets[0].size).toBe(1024);
            expect(parsed.assets[0].mime).toBe("image/png");
        });

        it("should handle multiple assets", () => {
            const entry2: ManifestEntry = {
                path: "./asset/cover.jpg",
                originalPath: "./cover.jpg",
                hash: "sha256:1111111111111111",
                size: 2048,
                mime: "image/jpeg",
            };
            const manifest: Manifest = {
                ...sampleManifest,
                assets: [sampleEntry, entry2],
            };
            const yaml = serializeManifest(manifest);
            const parsed = parseManifest(yaml);
            expect(parsed.assets).toHaveLength(2);
            expect(parsed.assets[1].path).toBe("./asset/cover.jpg");
        });
    });

    describe("parseManifest validation", () => {
        it("should throw on invalid yaml", () => {
            expect(() => parseManifest("not: [valid: yaml")).toThrow();
        });

        it("should throw on missing version", () => {
            expect(() => parseManifest("main: index.md\nassets: []")).toThrow("missing version");
        });

        it("should throw on missing main", () => {
            expect(() => parseManifest("version: v1\nassets: []")).toThrow("missing main");
        });
    });

    describe("guessMime", () => {
        it("should guess common image types", () => {
            expect(guessMime("photo.png")).toBe("image/png");
            expect(guessMime("photo.jpg")).toBe("image/jpeg");
            expect(guessMime("photo.jpeg")).toBe("image/jpeg");
            expect(guessMime("photo.gif")).toBe("image/gif");
            expect(guessMime("photo.svg")).toBe("image/svg+xml");
            expect(guessMime("photo.webp")).toBe("image/webp");
        });

        it("should return octet-stream for unknown", () => {
            expect(guessMime("file.xyz")).toBe("application/octet-stream");
        });
    });

    describe("computeSha256", () => {
        const tmpDirs: string[] = [];

        afterEach(() => {
            for (const d of tmpDirs) rmSync(d, { recursive: true, force: true });
            tmpDirs.length = 0;
        });

        it("should compute sha256 hash", () => {
            const dir = join(tmpdir(), `pack-test-${Date.now()}`);
            tmpDirs.push(dir);
            mkdirSync(dir, { recursive: true });
            const filePath = join(dir, "test.txt");
            writeFileSync(filePath, "hello world");

            const hash = computeSha256(filePath);
            expect(hash).toMatch(/^sha256:[a-f0-9]{64}$/);
        });
    });
});
