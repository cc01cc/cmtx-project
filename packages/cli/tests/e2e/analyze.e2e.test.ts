import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");
const FIXTURES = resolve(import.meta.dirname, "fixtures");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — analyze", () => {
    it("analyze images", () => {
        const out = execSync(`node ${CLI} analyze images ${FIXTURES}`, { encoding: "utf-8" });
        expect(out).toContain("images");
    });

    it("analyze links", () => {
        const out = execSync(`node ${CLI} analyze links ${FIXTURES}/sample.md --skip-http`, {
            encoding: "utf-8",
        });
        expect(out).toContain("Link Check Result");
    });

    it("analyze check-url", () => {
        const out = execSync(`node ${CLI} analyze check-url https://example.com`, {
            encoding: "utf-8",
        });
        expect(out).toContain("Link Check Result");
    });
});
