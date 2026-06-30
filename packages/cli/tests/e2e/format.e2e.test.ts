import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");
const FIXTURES = resolve(import.meta.dirname, "fixtures");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — format", () => {
    it("format command produces output", () => {
        const out = execSync(`node ${CLI} format ${FIXTURES}/sample.md --to html --dry-run`, {
            encoding: "utf-8",
        });
        expect(out).toBeTruthy();
    });
});
