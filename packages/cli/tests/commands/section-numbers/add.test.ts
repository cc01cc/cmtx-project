import { describe, expect, it } from "vitest";
import { command } from "../../../src/commands/section-numbers/add.js";

describe("section-numbers add command", () => {
    it("exports command definition", () => {
        expect(command).toBe("add <filePath>");
    });
});
