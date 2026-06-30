import { describe, expect, it } from "vitest";
import { command } from "../../../src/commands/analyze/images.js";

describe("analyze images command", () => {
    it("exports command definition", () => {
        expect(command).toBe("images <searchDir>");
    });
});
