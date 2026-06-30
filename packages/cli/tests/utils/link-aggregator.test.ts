import { describe, expect, it } from "vitest";
import { aggregateResults, addFileResult } from "../../src/utils/link-aggregator.js";
import type { CheckLinksResult } from "@cmtx/asset";

function makeResult(broken: number, total: number): CheckLinksResult {
    const results = [];
    for (let i = 0; i < broken; i++) {
        results.push({
            url: `https://example.com/broken-${i}`,
            type: "remote" as const,
            exists: false,
            statusCode: 404,
        });
    }
    for (let i = broken; i < total; i++) {
        results.push({
            url: `https://example.com/ok-${i}`,
            type: "remote" as const,
            exists: true,
            statusCode: 200,
        });
    }
    return {
        total,
        remoteCount: total,
        localCount: 0,
        remoteExistsCount: total - broken,
        remoteNotFoundCount: broken,
        remoteFailedCount: 0,
        localExistsCount: 0,
        localMissingCount: 0,
        results,
    };
}

describe("link-aggregator", () => {
    it("initializes with file count", () => {
        const agg = aggregateResults("/docs", ["/docs/a.md", "/docs/b.md"]);
        expect(agg.searchDir).toBe("/docs");
        expect(agg.fileCount).toBe(2);
        expect(agg.totalLinks).toBe(0);
        expect(agg.brokenCount).toBe(0);
        expect(agg.files).toHaveLength(0);
    });

    it("adds file results and computes relative paths", () => {
        const agg = aggregateResults("/docs", ["/docs/a.md"]);
        addFileResult(agg, "/docs/a.md", makeResult(1, 3));
        expect(agg.files[0].filePath).toBe("a.md");
        expect(agg.totalLinks).toBe(3);
        expect(agg.brokenCount).toBe(1);
    });
});
