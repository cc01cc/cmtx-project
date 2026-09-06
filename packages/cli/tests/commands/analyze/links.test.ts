import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import yargs from "yargs";
import {
    builder,
    checkLinksOptionsFromCommand,
    buildGlobPatterns,
    command,
} from "../../../src/commands/analyze/links.js";
import type { CheckLinksCommandOptions } from "../../../src/types/cli.js";

function parseLinksArgs(args: string[]): CheckLinksCommandOptions {
    return builder(yargs(args)).parseSync() as unknown as CheckLinksCommandOptions;
}

describe("analyze links command", () => {
    it("exports command definition", () => {
        expect(command).toBe("links [filePath]");
    });

    describe("builder options", () => {
        it("parses --skip-local and --skip-http", () => {
            const options = parseLinksArgs(["links", "file.md", "--skip-local", "--skip-http"]);
            expect(options["skip-local"]).toBe(true);
            expect(options["skip-http"]).toBe(true);
        });

        it("parses --depth and --glob", () => {
            const options = parseLinksArgs(["links", "docs", "--depth", "2", "--glob", "*.mdx"]);
            expect(options.depth).toBe(2);
            expect(options.glob).toBe("*.mdx");
        });

        it("parses --skip-code-blocks and --resolve-anchors", () => {
            const options = parseLinksArgs([
                "links",
                "file.md",
                "--skip-code-blocks",
                "--resolve-anchors",
            ]);
            expect(options["skip-code-blocks"]).toBe(true);
            expect(options["resolve-anchors"]).toBe(true);
        });

        it("parses --project-root", () => {
            const options = parseLinksArgs(["links", "file.md", "--project-root", "/tmp"]);
            // yargs builder 直通原文，不做 resolve。
            expect(options.projectRoot).toBe("/tmp");
        });

        it("parses --include-local as deprecated no-op", () => {
            const options = parseLinksArgs(["links", "file.md", "--include-local"]);
            expect(options["include-local"]).toBe(true);
        });

        it("parses --filter-domain", () => {
            const options = parseLinksArgs(["links", "file.md", "--filter-domain", "example.com"]);
            expect(options["filter-domain"]).toBe("example.com");
        });

        it("parses --strict", () => {
            const options = parseLinksArgs(["links", "file.md", "--strict"]);
            expect(options.strict).toBe(true);
        });

        it("uses default values for optional flags", () => {
            const options = parseLinksArgs(["links", "file.md"]);
            expect(options["skip-local"]).toBe(false);
            expect(options["skip-http"]).toBe(false);
            expect(options["skip-code-blocks"]).toBe(false);
            expect(options["resolve-anchors"]).toBe(false);
            expect(options.projectRoot).toBeUndefined();
            expect(options.depth).toBe(Number.POSITIVE_INFINITY);
            expect(options.glob).toBe("**/*.md");
            expect(options.strict).toBe(false);
        });
    });

    describe("buildGlobPatterns", () => {
        it("returns original glob when depth is Infinity", () => {
            expect(buildGlobPatterns("**/*.md", Number.POSITIVE_INFINITY)).toEqual(["**/*.md"]);
        });

        it("returns *.md for depth 0", () => {
            expect(buildGlobPatterns("**/*.md", 0)).toEqual(["*.md"]);
        });

        it("returns */*.md for depth 1", () => {
            expect(buildGlobPatterns("**/*.md", 1)).toEqual(["*/*.md"]);
        });

        it("returns nested segments for depth 2", () => {
            expect(buildGlobPatterns("**/*.md", 2)).toEqual(["*/*/*.md"]);
        });

        it("applies depth to custom glob", () => {
            expect(buildGlobPatterns("*.mdx", 2)).toEqual(["*/*/*.mdx"]);
        });

        it("falls back to *.md when glob suffix is empty", () => {
            expect(buildGlobPatterns("**/", 1)).toEqual(["*/*.md"]);
        });
    });

    describe("checkLinksOptionsFromCommand", () => {
        it("maps skip flags to includeLocal/skipLocal/skipHttp", () => {
            const options = checkLinksOptionsFromCommand({
                "skip-local": true,
                "skip-http": true,
                "filter-domain": "example.com",
                concurrency: 3,
                timeout: 10000,
            } as CheckLinksCommandOptions);

            expect(options.includeLocal).toBe(false);
            expect(options.skipLocal).toBe(true);
            expect(options.skipHttp).toBe(true);
            expect(options.filterDomain).toBe("example.com");
            expect(options.concurrency).toBe(3);
            expect(options.timeout).toBe(10000);
        });

        it("maps new flags resolveAnchors and projectRoot", () => {
            const options = checkLinksOptionsFromCommand({
                "skip-local": false,
                "skip-http": false,
                "resolve-anchors": true,
                projectRoot: "/tmp",
            } as CheckLinksCommandOptions);

            expect(options.resolveAnchors).toBe(true);
            // checkLinksOptionsFromCommand 会 resolve()，跨平台断言用 resolve() 构造期望值。
            expect(options.projectRoot).toBe(resolve("/tmp"));
        });

        it("defaults includeLocal to true when skip-local is false", () => {
            const options = checkLinksOptionsFromCommand({
                "skip-local": false,
                "skip-http": false,
            } as CheckLinksCommandOptions);

            expect(options.includeLocal).toBe(true);
            expect(options.skipLocal).toBe(false);
            expect(options.skipHttp).toBe(false);
        });
    });
});
