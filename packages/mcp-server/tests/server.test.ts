import { describe, expect, it } from "vitest";
import { getBooleanArg, getNumberArg, getStringArg } from "../src/server.js";

describe("getStringArg", () => {
    it("should return value for string key", () => {
        expect(getStringArg({ name: "hello" }, "name")).toBe("hello");
    });

    it("should return undefined for non-string value", () => {
        expect(getStringArg({ count: 42 }, "count")).toBeUndefined();
        expect(getStringArg({ flag: true }, "flag")).toBeUndefined();
        expect(getStringArg({ data: null }, "data")).toBeUndefined();
        expect(getStringArg({ obj: {} }, "obj")).toBeUndefined();
        expect(getStringArg({ arr: [] }, "arr")).toBeUndefined();
    });

    it("should return undefined for missing key", () => {
        expect(getStringArg({}, "missing")).toBeUndefined();
        expect(getStringArg({ name: "hello" }, "other")).toBeUndefined();
    });

    it("should handle empty string", () => {
        expect(getStringArg({ name: "" }, "name")).toBe("");
    });

    it("should handle undefined args gracefully", () => {
        expect(getStringArg({} as Record<string, unknown>, "key")).toBeUndefined();
    });

    it("should handle numeric string", () => {
        expect(getStringArg({ val: "42" }, "val")).toBe("42");
    });

    it("should handle boolean string", () => {
        expect(getStringArg({ val: "true" }, "val")).toBe("true");
        expect(getStringArg({ val: "false" }, "val")).toBe("false");
    });
});

describe("getNumberArg", () => {
    it("should return value for number key", () => {
        expect(getNumberArg({ count: 42 }, "count")).toBe(42);
        expect(getNumberArg({ pi: 3.14 }, "pi")).toBe(3.14);
        expect(getNumberArg({ zero: 0 }, "zero")).toBe(0);
        expect(getNumberArg({ negative: -1 }, "negative")).toBe(-1);
    });

    it("should return undefined for non-number value", () => {
        expect(getNumberArg({ name: "42" }, "name")).toBeUndefined();
        expect(getNumberArg({ flag: true }, "flag")).toBeUndefined();
        expect(getNumberArg({ data: null }, "data")).toBeUndefined();
    });

    it("should return undefined for missing key", () => {
        expect(getNumberArg({}, "missing")).toBeUndefined();
    });

    it("should handle NaN explicitly", () => {
        expect(getNumberArg({ val: NaN }, "val")).toBeNaN();
    });

    it("should handle Infinity", () => {
        expect(getNumberArg({ val: Infinity }, "val")).toBe(Infinity);
    });
});

describe("getBooleanArg", () => {
    it("should return true only for literal true", () => {
        expect(getBooleanArg({ flag: true }, "flag")).toBe(true);
    });

    it("should return false for false literal", () => {
        expect(getBooleanArg({ flag: false }, "flag")).toBe(false);
    });

    it("should return false for non-boolean values", () => {
        expect(getBooleanArg({ val: "true" }, "val")).toBe(false);
        expect(getBooleanArg({ val: 1 }, "val")).toBe(false);
        expect(getBooleanArg({ val: "false" }, "val")).toBe(false);
        expect(getBooleanArg({ val: 0 }, "val")).toBe(false);
        expect(getBooleanArg({ val: null }, "val")).toBe(false);
        expect(getBooleanArg({ val: {} }, "val")).toBe(false);
        expect(getBooleanArg({}, "missing")).toBe(false);
    });
});
