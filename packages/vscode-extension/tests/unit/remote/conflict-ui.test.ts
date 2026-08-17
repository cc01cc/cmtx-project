import { describe, expect, it } from "vitest";
import { mapChoice } from "../../../src/remote/conflict-ui";

describe("remote/conflict-ui：三选文案映射", () => {
    it("用远端 → remote", () => {
        expect(mapChoice("用远端（放弃本地改动）")).toBe("remote");
    });

    it("本地强推 → local", () => {
        expect(mapChoice("本地强推（重建草稿覆盖远端）")).toBe("local");
    });

    it("存冲突副本 → copy", () => {
        expect(mapChoice("存冲突副本（本地改动另存，应用远端）")).toBe("copy");
    });

    it("查看 diff → diff（调用方重开选择）", () => {
        expect(mapChoice("查看 diff…")).toBe("diff");
    });

    it("取消/未知 → null", () => {
        expect(mapChoice(undefined)).toBeNull();
        expect(mapChoice("其他")).toBeNull();
    });
});
