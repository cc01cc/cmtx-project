import { describe, expect, it } from "vitest";
import { command } from "../../../src/commands/file/upload.js";

describe("file upload command", () => {
    it("exports command definition", () => {
        expect(command).toBe("upload <filePath>");
    });
});
