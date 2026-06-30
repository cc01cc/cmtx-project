import { describe, expect, it } from "vitest";
import { command } from "../../src/commands/format.js";

describe("format command", () => {
    it("exports command definition", () => {
        expect(command).toBe("format <filePath>");
    });
});
