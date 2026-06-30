import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");
const FIXTURES = resolve(import.meta.dirname, "fixtures", "links-dir");
const ANCHOR_FIXTURES = resolve(import.meta.dirname, "fixtures", "links-anchors");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — analyze links directory scan", () => {
    it("scans a directory and reports broken local links", () => {
        const out = execSync(`node ${CLI} analyze links ${FIXTURES} --skip-http`, {
            encoding: "utf-8",
        });
        expect(out).toContain("page-b.md");
        expect(out).toContain("missing.md");
        expect(out).toContain("MISSING");
        expect(out).toContain("1 broken links found");
    });

    it("exits with code 1 in strict mode when broken links exist", () => {
        expect(() =>
            execSync(`node ${CLI} analyze links ${FIXTURES} --skip-http --strict`, {
                encoding: "utf-8",
            }),
        ).toThrow();
    });

    it("respects --depth to limit recursion", () => {
        const out = execSync(`node ${CLI} analyze links ${FIXTURES} --skip-http --depth 0`, {
            encoding: "utf-8",
        });
        expect(out).toContain("2 files scanned");
        expect(out).toContain("1 broken links found");
    });

    it("validates heading anchors with --resolve-anchors", () => {
        const out = execSync(
            `node ${CLI} analyze links ${ANCHOR_FIXTURES}/page-c.md --skip-http --resolve-anchors`,
            { encoding: "utf-8" },
        );
        expect(out).toContain("#1-环境变量");
        expect(out).toContain("#missing");
        expect(out).toContain("local  MISSING");
    });

    it("skips links inside code blocks with --skip-code-blocks", () => {
        const out = execSync(
            `node ${CLI} analyze links ${ANCHOR_FIXTURES}/page-d.md --skip-http --skip-code-blocks`,
            { encoding: "utf-8" },
        );
        expect(out).not.toContain("not-real.md");
        expect(out).not.toContain("also-not-real.md");
        expect(out).toContain("page-c.md");
        expect(out).toContain("local       OK");
    });

    it("resolves out-of-root paths with --project-root", () => {
        const out = execSync(
            `node ${CLI} analyze links ${ANCHOR_FIXTURES}/sub --skip-http --project-root ${ANCHOR_FIXTURES}`,
            { encoding: "utf-8" },
        );
        expect(out).toContain("0 broken links found");
    });
});
