import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");
const FIXTURES = resolve(import.meta.dirname, "fixtures");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — publish", () => {
    it("publish dry-run produces output", () => {
        const outDir = mkdtempSync(join(tmpdir(), "cmtx-e2e-"));
        const out = execSync(`node ${CLI} publish ${FIXTURES}/sample.md -t ${outDir} --dry-run`, {
            encoding: "utf-8",
        });
        expect(out).toBeTruthy();
    });
});
