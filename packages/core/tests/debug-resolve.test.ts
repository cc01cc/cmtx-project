import { describe, expect, it } from "vitest";
import { parseImages } from "../src/parser.js";

describe("debug resolve", () => {
    it("should resolve parser.js", () => {
        expect(typeof parseImages).toBe("function");
    });
});
