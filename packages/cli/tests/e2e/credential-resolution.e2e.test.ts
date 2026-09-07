import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execSync } from "node:child_process";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const CLI = resolve(import.meta.dirname, "../../dist/cli.mjs");

// PLAN-279 回归：配置文件＋.env 注入链，以及无凭据报错指引。
// 约束：只用 dummy 凭证；presign 为本地签名计算，不产生任何网络请求。
const DUMMY_BUCKET = "plan279dummybucket";
const DUMMY_REGION = "oss-cn-hangzhou";

function scrubbedEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const key of Object.keys(env)) {
        if (key.startsWith("CMTX_") || key.startsWith("TEST_CMTX_")) delete env[key];
    }
    return env;
}

describe.runIf(process.env.CMTX_E2E !== "false")(
    "CLI E2E — credential resolution (PLAN-279)",
    () => {
        let dir: string;

        beforeEach(() => {
            dir = mkdtempSync(join(tmpdir(), "cmtx-plan279-"));
        });

        afterEach(() => {
            rmSync(dir, { recursive: true, force: true });
        });

        it("resolves credentials from config file + .cmtx/.env (offline presign)", () => {
            mkdirSync(join(dir, ".cmtx"), { recursive: true });
            writeFileSync(
                join(dir, ".cmtx", "config.yaml"),
                [
                    "version: v2",
                    "storages:",
                    "  default:",
                    "    adapter: aliyun-oss",
                    "    config:",
                    `      region: \${CMTX_ALIYUN_REGION:-${DUMMY_REGION}}`,
                    "      bucket: ${CMTX_ALIYUN_BUCKET}",
                    "      accessKeyId: ${CMTX_ALIYUN_ACCESS_KEY_ID}",
                    "      accessKeySecret: ${CMTX_ALIYUN_ACCESS_KEY_SECRET}",
                    "",
                ].join("\n"),
            );
            // fixture 只用 dummy 凭证（PLAN-279 安全纪律）
            writeFileSync(
                join(dir, ".cmtx", ".env"),
                [
                    "CMTX_ALIYUN_ACCESS_KEY_ID=dummy-plan279-key-id",
                    "CMTX_ALIYUN_ACCESS_KEY_SECRET=dummy-plan279-key-secret",
                    `CMTX_ALIYUN_BUCKET=${DUMMY_BUCKET}`,
                    "",
                ].join("\n"),
            );

            const out = execSync(
                `node ${CLI} image presign --url https://${DUMMY_BUCKET}.${DUMMY_REGION}.aliyuncs.com/img.png`,
                { encoding: "utf-8", cwd: dir, env: scrubbedEnv() },
            );
            // 注入链证据：.env 的 bucket 进入默认域名与签名输出
            expect(out).toContain(DUMMY_BUCKET);
            expect(out).toContain("预签名 URL");
            expect(out).toContain("Signature=");
            expect(out).not.toContain("CMTX_ALIYUN_BUCKET");
            expect(out).not.toContain("dummy-plan279-key-secret");
        });

        it("fails with guidance when neither config nor credentials exist", () => {
            let errOut = "";
            try {
                execSync(`node ${CLI} image presign --url https://example.com/img.png`, {
                    encoding: "utf-8",
                    cwd: dir,
                    env: scrubbedEnv(),
                });
            } catch (e) {
                const err = e as { stdout?: string; stderr?: string; message: string };
                errOut = `${err.stdout ?? ""}\n${err.stderr ?? ""}\n${err.message}`;
            }
            expect(errOut).toContain("未找到配置文件");
        });
    },
);
