import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");
const FIXTURES = resolve(import.meta.dirname, "fixtures");

describe.runIf(process.env.CMTX_E2E !== "false")("CLI E2E — image", () => {
    it("analyze images reports image references", () => {
        const out = execSync(`node ${CLI} analyze images ${FIXTURES}`, { encoding: "utf-8" });
        expect(out).toBeTruthy();
    });

    it("image cleanup without dir shows available", () => {
        const out = execSync(`node ${CLI} image cleanup ${FIXTURES} --dry-run`, {
            encoding: "utf-8",
        });
        expect(out).toBeTruthy();
    });
});
