/**
 * diff3 三方合并（DEV-017 §7.3：base + 本地 + 远端）。
 * 行级 LCS 变更区间算法：非重叠变更自动合并；任一区间的双方改动不一致即整体冲突，
 * 交由用户三选（用远端 / 本地强推 / 存冲突副本），本函数不做部分区间冲突标记输出。
 */

/** 合并结果 */
export interface MergeResult {
    /** conflict=false 时提供合并产物 */
    merged?: string;
    /** true 时无法自动合并，调用方走用户三选 */
    conflict: boolean;
}

/** 变更区间（基于 base 行坐标的半开区间 [start, end)，replacement 为替换后的行） */
interface ChangeRange {
    start: number;
    end: number;
    replacement: string[];
}

/** LCS 行 diff：返回 a→b 的变更区间列表（base 坐标） */
function diffRanges(a: string[], b: string[]): ChangeRange[] {
    const n = a.length;
    const m = b.length;
    // LCS 长度表（O(n*m)；文档行数现实规模可接受）
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }
    const ranges: ChangeRange[] = [];
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
        if (i < n && j < m && a[i] === b[j]) {
            i++;
            j++;
            continue;
        }
        const start = i;
        const startJ = j;
        while (i < n || j < m) {
            if (i < n && j < m && a[i] === b[j]) break;
            // 前进到下一个对齐点：优先消耗 LCS 路径上的一侧
            if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) i++;
            else j++;
            if (i >= n && j >= m) break;
            if (i < n && j < m && a[i] === b[j]) break;
        }
        ranges.push({ start, end: i, replacement: b.slice(startJ, j) });
    }
    return ranges;
}

/**
 * 三方合并。
 * @param base 上次同步点内容
 * @param local 本地当前内容
 * @param remote 远端当前内容
 * @returns 可合并时 `{ merged, conflict: false }`；否则 `{ conflict: true }`
 */
export function diff3Merge(base: string, local: string, remote: string): MergeResult {
    if (local === remote) return { merged: remote, conflict: false };
    if (base === local) return { merged: remote, conflict: false };
    if (base === remote) return { merged: local, conflict: false };

    const baseLines = base.split("\n");
    const localChanges = diffRanges(baseLines, local.split("\n"));
    const remoteChanges = diffRanges(baseLines, remote.split("\n"));

    const out: string[] = [];
    let pos = 0; // base 行游标
    let li = 0;
    let ri = 0;
    const linesEqual = (x: string[], y: string[]): boolean => x.length === y.length && x.every((v, k) => v === y[k]);

    while (li < localChanges.length || ri < remoteChanges.length) {
        const lc = localChanges[li];
        const rc = remoteChanges[ri];
        if (lc && (!rc || lc.start < rc.start)) {
            // 仅本地变更：检查是否与后续远端区间重叠
            const overlapsRemote = remoteChanges.some((r) => r.start < lc.end && r.end > lc.start);
            if (overlapsRemote) return { conflict: true };
            out.push(...baseLines.slice(pos, lc.start), ...lc.replacement);
            pos = lc.end;
            li++;
        } else if (rc && (!lc || rc.start < lc.start)) {
            // 仅远端变更：检查是否与后续本地区间重叠
            const overlapsLocal = localChanges.some((l) => l.start < rc.end && l.end > rc.start);
            if (overlapsLocal) return { conflict: true };
            out.push(...baseLines.slice(pos, rc.start), ...rc.replacement);
            pos = rc.end;
            ri++;
        } else if (lc && rc && lc.start === rc.start) {
            // 同一起始区间：内容一致则合并一次，否则冲突
            if (lc.end === rc.end && linesEqual(lc.replacement, rc.replacement)) {
                out.push(...baseLines.slice(pos, lc.start), ...lc.replacement);
                pos = lc.end;
                li++;
                ri++;
            } else {
                return { conflict: true };
            }
        } else {
            return { conflict: true };
        }
    }
    out.push(...baseLines.slice(pos));
    return { merged: out.join("\n"), conflict: false };
}
