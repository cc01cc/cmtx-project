/**
 * cleanup 命令集成测试：验证迁移后的 handler 经统一 ConfigLoader
 * 从 .cmtx/config.yaml + .cmtx/.env 读取规则与 ${VAR} 替换。
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handler } from "../../../src/commands/image/cleanup.js";

describe("cleanup command config integration", () => {
    let tmp: string;
    let prevCwd: string;

    beforeEach(() => {
        tmp = mkdtempSync(join(tmpdir(), "cmtx-cli-cleanup-"));
        mkdirSync(join(tmp, ".cmtx"), { recursive: true });
        mkdirSync(join(tmp, "assets"), { recursive: true });
        prevCwd = process.cwd();
        process.chdir(tmp);
    });

    afterEach(() => {
        process.chdir(prevCwd);
        rmSync(tmp, { recursive: true, force: true });
    });

    it("reads rules from .cmtx/config.yaml and substitutes ${VAR} from .cmtx/.env", async () => {
        writeFileSync(
            join(tmp, ".cmtx", "config.yaml"),
            [
                "version: v2",
                "rules:",
                "  cleanup-images:",
                "    baseDirectory: ./assets",
                "    strategy: \"${CMTX_TEST_KEY}\"",
                "",
            ].join("\n"),
        );
        writeFileSync(join(tmp, ".cmtx", ".env"), "CMTX_TEST_KEY=trash\n");
        writeFileSync(join(tmp, "assets", "orphan.png"), "x");

        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        const infoSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        const options = {
            verbose: false,
            dryRun: true,
            force: true,
            yes: true,
            searchDir: undefined,
            projectRoot: undefined,
            strategy: undefined,
            moveDir: undefined,
            config: undefined,
        } as unknown as Parameters<typeof handler>[0];

        await handler(options);

        // .env 被自动加载并注入 ${CMTX_TEST_KEY}，不应出现"环境变量未设置"告警
        expect(warnSpy).not.toHaveBeenCalledWith(
            expect.stringContaining("环境变量未设置：CMTX_TEST_KEY"),
        );
        // 扫描目录应解析自 config 的 rules.cleanup-images.baseDirectory
        const scanned = infoSpy.mock.calls.some((c) =>
            String(c[0]).includes(join(tmp, "assets")),
        );
        expect(scanned).toBe(true);

        warnSpy.mockRestore();
        infoSpy.mockRestore();
    });
});
