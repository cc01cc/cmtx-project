import { describe, it, expect } from "vitest";
import { diff3Merge } from "../src/index.js";

describe("diff3Merge（三方合并）", () => {
    const base = ["# Title", "", "line-1", "line-2", "line-3"].join("\n");

    it("三方一致 → 无冲突", () => {
        const r = diff3Merge(base, base, base);
        expect(r.conflict).toBe(false);
        expect(r.merged).toBe(base);
    });

    it("仅本地修改 → 取本地", () => {
        const local = base.replace("line-2", "line-2-local");
        const r = diff3Merge(base, local, base);
        expect(r.conflict).toBe(false);
        expect(r.merged).toBe(local);
    });

    it("仅远端修改 → 取远端", () => {
        const remote = base.replace("line-2", "line-2-remote");
        const r = diff3Merge(base, base, remote);
        expect(r.conflict).toBe(false);
        expect(r.merged).toBe(remote);
    });

    it("双方非重叠修改 → 自动合并", () => {
        const local = base.replace("line-1", "line-1-local");
        const remote = base.replace("line-3", "line-3-remote");
        const r = diff3Merge(base, local, remote);
        expect(r.conflict).toBe(false);
        expect(r.merged).toContain("line-1-local");
        expect(r.merged).toContain("line-3-remote");
    });

    it("双方相同修改（范围与内容完全一致）→ 去重合并", () => {
        const both = base.replace("line-2", "line-2-same");
        const r = diff3Merge(base, both, both);
        expect(r.conflict).toBe(false);
        expect(r.merged).toBe(both);
    });

    it("本地修改为远端修改子集（区间重叠但内容不同）→ 保守判定冲突（GNU diff3 语义，不做子集吸收）", () => {
        const local = base.replace("line-2", "line-2-same");
        const remote = base.replace("line-1", "line-1-x").replace("line-2", "line-2-same");
        const r = diff3Merge(base, local, remote);
        expect(r.conflict).toBe(true); // 用户三选时选「用远端」无损（远端已含本地改动）
    });

    it("同行冲突修改 → conflict", () => {
        const local = base.replace("line-2", "line-2-local");
        const remote = base.replace("line-2", "line-2-remote");
        const r = diff3Merge(base, local, remote);
        expect(r.conflict).toBe(true);
        expect(r.merged).toBeUndefined();
    });

    it("一侧删除、另一侧修改同行 → conflict", () => {
        const local = base.split("\n").filter((l) => l !== "line-2").join("\n");
        const remote = base.replace("line-2", "line-2-edited");
        const r = diff3Merge(base, local, remote);
        expect(r.conflict).toBe(true);
    });

    it("双方在不同行新增 → 自动合并", () => {
        const local = [base, "local-new-line"].join("\n");
        const remote = base.replace("# Title", "# Title\nremote-new-line");
        const r = diff3Merge(base, local, remote);
        expect(r.conflict).toBe(false);
        expect(r.merged).toContain("local-new-line");
        expect(r.merged).toContain("remote-new-line");
    });
});
