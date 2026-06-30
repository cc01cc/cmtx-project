import { describe, expect, it } from "vitest";
import { command } from "../../../src/commands/section-numbers/remove.js";

describe("section-numbers remove command", () => {
    it("exports command definition", () => {
        expect(command).toBe("remove <filePath>");
    });
});
