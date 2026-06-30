import { describe, expect, it } from "vitest";
import { command } from "../../../src/commands/analyze/check-url.js";

describe("analyze check-url command", () => {
    it("exports command definition", () => {
        expect(command).toBe("check-url <url>");
    });
});
