#!/usr/bin/env node
/**
 * check-api-docs-sync.mjs（PLAN-251 M3.2 重构版）
 * 检查代码中的 public export 与手写文档是否同步。
 *
 * 与旧版差异：
 *   - 包与文档清单自动发现（packages/* + docs/i18n/{zh-Hans,en}/{pkg}/API-*.md），
 *     不再硬编码包列表；新增包自动纳入检查。
 *   - 双语检查：en 缺失单独报告为 [EN-MISSING]。
 *   - 文档 API 名称提取覆盖 H3 标题、代码块声明、表格首列 `code`。
 *   - CLI 命令覆盖：packages/cli/src/commands 下 command = "..." 必须出现在
 *     cli USR-002（中英）中；Bundle API（pack/unpack/validateBundle/inspectBundle/
 *     uploadBundle）必须出现在 asset/storage 文档中。
 *
 * 用法:
 *   node scripts/check-api-docs-sync.mjs
 *   node scripts/check-api-docs-sync.mjs core     # 仅检查 @cmtx/core
 *
 * 报告:
 *   [MISSING]    代码中有但中文 API 文档未收录
 *   [EN-MISSING] 中文有但英文 API 文档未收录
 *   [STALE]      文档中有但代码中已不存在
 *   [SIGNATURE]  文档中的函数参数名与代码不一致
 *   [CLI]        CLI 命令在 USR-002 中缺失
 *   [BUNDLE]     Bundle API 在文档中缺失
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { join, dirname, resolve, basename } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const LANGS = ["zh-Hans", "en"];

// 包 → 文档目录覆盖：文档与包目录不同名时显式映射（如 adapter-nodejs 与
// markdown-it-presigned-url 共用同一份手写 API 文档）。
const DOC_DIR_OVERRIDE = {
    "markdown-it-presigned-url-adapter-nodejs": "markdown-it-presigned-url",
};

function docDir(pkgDir, lang) {
    return join(ROOT, "docs/i18n", lang, DOC_DIR_OVERRIDE[pkgDir] ?? pkgDir);
}

function apiDocFiles(pkgDir, lang) {
    const dir = docDir(pkgDir, lang);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((f) => /^API-.*\.md$/.test(f))
        .map((f) => join(dir, f));
}

// ── Step 0: 自动发现包 ──────────────────────────────────────────
function discoverPkgs() {
    const out = [];
    for (const dir of readdirSync(join(ROOT, "packages"), { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        const pkgJsonPath = join(ROOT, "packages", dir.name, "package.json");
        if (!existsSync(pkgJsonPath)) continue;
        try {
            const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf-8"));
            if (typeof pkgJson.name === "string" && pkgJson.name.startsWith("@cmtx/")) {
                out.push({ dir: dir.name, scope: pkgJson.name });
            }
        } catch {
            // 解析失败跳过
        }
    }
    return out.sort((a, b) => (a.dir < b.dir ? -1 : 1));
}

// ── Step 1: 从 index.ts 提取 export 名称与种类 ────────────────
// kind: "value"（function/class/const/enum，有运行时实体）或
//       "type"（interface/type，仅类型层；完整覆盖由 TypeDoc 承担）。
function extractExports(filePath) {
    if (!existsSync(filePath)) return new Map();
    const content = readFileSync(filePath, "utf-8");
    const exports = new Map(); // name → { src, kind }

    for (const m of content.matchAll(
        /^export\s+(?:default\s+)?(?:async\s+)?(function|class|interface|type|enum|const)\s+(\w+)/gm,
    )) {
        const kind = m[1] === "interface" || m[1] === "type" ? "type" : "value";
        exports.set(m[2], { src: filePath, kind });
    }
    const kindOf = (name, typeOnly, scopeContent = content) => {
        if (typeOnly) return "type";
        const decl = new RegExp(
            `(?:export\\s+)?(?:async\\s+)?(?:function|class|const|enum)\\s+${name}\\b`,
        );
        return decl.test(scopeContent) ? "value" : "type";
    };
    const put = (name, src, kind) => {
        const prev = exports.get(name);
        if (!prev || (prev.kind === "type" && kind === "value")) {
            exports.set(name, { src, kind });
        } else if (src !== filePath && prev.src === filePath) {
            prev.src = src;
        }
    };
    for (const m of content.matchAll(/export\s+(?:type\s+)?\{\s*([^}]+)\}/g)) {
        const typeOnly = /^export\s+type\s*\{/.test(m[0]);
        for (const item of m[1].matchAll(/\b(\w+)\b/g)) {
            const name = item[1];
            if (name === "type" || name === "as") continue;
            put(name, filePath, kindOf(name, typeOnly));
        }
    }
    for (const m of content.matchAll(
        /export\s+(?:\w+\s+)?\{\s*([^}]+)\}\s*from\s+["']\.\/([^"']+)["']/g,
    )) {
        const sourceModule = m[2].replace(/\.\w+$/, "");
        for (const item of m[1].matchAll(/\b(\w+)\b/g)) {
            const name = item[1];
            if (name === "type" || name === "as") continue;
            const sourcePath = resolve(dirname(filePath), `${sourceModule}.ts`);
            const src = existsSync(sourcePath) ? sourcePath : filePath;
            // 跟随一跳：在源文件中判定值/类型
            let kind = "type";
            if (existsSync(sourcePath)) {
                kind = kindOf(name, false, readFileSync(sourcePath, "utf-8"));
            }
            put(name, src, kind);
        }
    }
    return exports;
}

function collectPkgExports(pkgDir) {
    const pkgPath = join(ROOT, "packages", pkgDir);
    if (!existsSync(pkgPath)) return new Map();
    const allExports = new Map();

    const mainIndex = join(pkgPath, "src/index.ts");
    for (const [name, info] of extractExports(mainIndex)) {
        allExports.set(name, info);
    }

    // 子路径导出：读取 package.json exports 字段
    const pkgJsonPath = join(pkgPath, "package.json");
    if (existsSync(pkgJsonPath)) {
        try {
            const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf-8"));
            const exports = pkgJson.exports;
            if (exports && typeof exports === "object") {
                for (const [subpath, _cfg] of Object.entries(exports)) {
                    if (subpath === "." || subpath.startsWith("./internal")) continue;
                    const subRel = subpath.replace(/^\.\//, "");
                    let subIndex = join(pkgPath, "src", subRel, "index.ts");
                    if (!existsSync(subIndex)) {
                        subIndex = join(pkgPath, "src", subRel + ".ts");
                    }
                    if (existsSync(subIndex)) {
                        for (const [name, info] of extractExports(subIndex)) {
                            const prev = allExports.get(name);
                            if (!prev || (prev.kind === "type" && info.kind === "value")) {
                                allExports.set(name, info);
                            }
                        }
                    }
                }
            }
        } catch {
            // 解析失败跳过
        }
    }
    return allExports;
}

// ── Step 2/3: 签名提取（沿用旧逻辑） ────────────────────────────
function parseParams(paramsStr) {
    if (!paramsStr || paramsStr.trim() === "") return [];
    const names = [];
    let depth = 0;
    let current = "";
    for (const ch of paramsStr) {
        if (ch === "," && depth === 0) {
            const trimmed = current.trim();
            const name = trimmed.split(":")[0].split("=")[0].trim().replace(/\?$/, "");
            if (name && name !== "...") names.push(name);
            current = "";
        } else {
            if (ch === "<" || ch === "{" || ch === "(") depth++;
            if (ch === ">" || ch === "}" || ch === ")") depth--;
            current += ch;
        }
    }
    const trimmed = current.trim();
    const name = trimmed.split(":")[0].split("=")[0].trim().replace(/\?$/, "");
    if (name) names.push(name);
    return names;
}

function extractCodeParams(sourceFile, funcName) {
    if (!existsSync(sourceFile)) return null;
    const content = readFileSync(sourceFile, "utf-8");
    const funcMatch = content.match(
        new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${funcName}\\s*\\(([^)]*)\\)`),
    );
    if (!funcMatch) return null;
    return parseParams(funcMatch[1]);
}

function extractDocParamsFromFiles(files, funcName) {
    for (const fp of files) {
        if (!existsSync(fp)) continue;
        const content = readFileSync(fp, "utf-8");
        const codeBlocks = content.matchAll(/```(?:ts|typescript)\r?\n([\s\S]*?)```/g);
        for (const block of codeBlocks) {
            const funcMatch = block[1].match(
                new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${funcName}\\s*\\(([^)]*)\\)`),
            );
            if (!funcMatch) continue;
            return parseParams(funcMatch[1]);
        }
    }
    return null;
}

// ── Step 4: 文档 API 名称提取（H3 + 代码声明 + 表格首列） ───────
function extractDocApis(files) {
    const names = new Set();
    for (const fp of files) {
        if (!existsSync(fp)) continue;
        const content = readFileSync(fp, "utf-8");
        for (const m of content.matchAll(/^###\s+(?:\d+\.\s*)+?`?(\w+)`?\s*$/gm)) {
            names.add(m[1]);
        }
        // H4 API 条目仅收大写开头（如 #### ValidationResult (class)），避免误收“返回值”等小节
        for (const m of content.matchAll(/^####\s+`?([A-Z]\w+)`?(?:\s*\(.*\))?\s*$/gm)) {
            names.add(m[1]);
        }
        const codeBlocks = content.matchAll(/```(?:ts|typescript)\r?\n([\s\S]*?)```/g);
        for (const block of codeBlocks) {
            for (const sig of block[1].matchAll(
                /^(?:export\s+)?(?:function|class|interface|type|enum|const)\s+(\w+)/gm,
            )) {
                names.add(sig[1]);
            }
        }
        // 表格首列 `code`（如 | `checkLinks` | ... |，含 `name(args)` 形式）
        for (const m of content.matchAll(/^\|\s*`(\w+)(?:\([^)]*\))?`\s*\|/gm)) {
            names.add(m[1]);
        }
    }
    return names;
}

// ── Step 5: CLI 命令提取 ────────────────────────────────────────
function collectCliCommands() {
    const cmds = new Set();
    const walk = (dir) => {
        if (!existsSync(dir)) return;
        for (const e of readdirSync(dir, { withFileTypes: true })) {
            const p = join(dir, e.name);
            if (e.isDirectory()) {
                walk(p);
                continue;
            }
            if (!e.name.endsWith(".ts")) continue;
            const content = readFileSync(p, "utf-8");
            for (const m of content.matchAll(/export\s+const\s+command\s*=\s*"([^"]+)"/g)) {
                // "bundle" / "pack <input>" / "file <command>" → 取首 token
                const head = m[1].trim().split(/\s+/)[0];
                if (head && head !== "<command>") cmds.add(head);
            }
        }
    };
    walk(join(ROOT, "packages/cli/src/commands"));
    return cmds;
}

function usrText(pkgDir, lang) {
    const dir = docDir(pkgDir, lang);
    if (!existsSync(dir)) return "";
    return readdirSync(dir)
        .filter((f) => /^(USR-.*|README)\.md$/.test(f))
        .map((f) => readFileSync(join(dir, f), "utf-8"))
        .join("\n");
}

// ── Main ────────────────────────────────────────────────────────
const targetPkg = process.argv[2];
let hasIssue = false;

function isLikelyApiName(name) {
    if (name.length <= 2) return false;
    if (/^[a-z]+$/.test(name) && name.length <= 5) return false;
    return true;
}

const pkgs = discoverPkgs().filter((p) => !targetPkg || p.dir === targetPkg);
if (targetPkg && pkgs.length === 0) {
    console.error(`未知包: ${targetPkg}`);
    process.exit(2);
}

// 预收集全部包导出（供跨包共享文档判定）
const allPkgApis = new Map();
for (const { dir, scope } of discoverPkgs()) {
    allPkgApis.set(dir, { scope, apis: collectPkgExports(dir) });
}

for (const { dir: pkgDir, scope: pkgLabel } of pkgs) {
    const codeApis = collectPkgExports(pkgDir);
    if (codeApis.size === 0) continue;

    const zhFiles = apiDocFiles(pkgDir, "zh-Hans");
    const enFiles = apiDocFiles(pkgDir, "en");
    if (zhFiles.length === 0) continue; // 应用层包（cli/mcp-server/vscode-extension）无 API-*.md，走 CLI 检查

    const zhApis = extractDocApis(zhFiles);
    const enApis = extractDocApis(enFiles);

    for (const [name, info] of [...codeApis.entries()].sort()) {
        if (!isLikelyApiName(name)) continue;
        const inZh = zhApis.has(name);
        const inEn = enFiles.length > 0 && enApis.has(name);
        if (info.kind === "value") {
            // 值导出必须在手写文档中收录（类型由 TypeDoc 全量覆盖）
            if (!inZh) {
                console.log(`[MISSING] ${pkgLabel}: ${name} — 代码中存在但中文 API 文档未收录`);
                hasIssue = true;
            } else if (!inEn) {
                console.log(`[EN-MISSING] ${pkgLabel}: ${name} — 中文已收录但英文 API 文档未收录`);
                hasIssue = true;
            }
        } else if (!inZh && !inEn) {
            // 纯类型：手写文档未收录仅提示（TypeDoc 为完整类型参考），不阻断
            console.log(
                `[TYPE-COVERAGE] ${pkgLabel}: ${name} — 类型仅见于 TypeDoc，手写文档未收录`,
            );
        }
    }

    const docH3 = new Set();
    for (const fp of zhFiles) {
        const c = readFileSync(fp, "utf-8");
        for (const m of c.matchAll(/^###\s+(?:\d+\.\s*)+?`?(\w+)`?\s*$/gm)) {
            if (isLikelyApiName(m[1])) docH3.add(m[1]);
        }
        for (const m of c.matchAll(/^####\s+`?([A-Z]\w+)`?(?:\s*\(.*\))?\s*$/gm)) {
            if (isLikelyApiName(m[1])) docH3.add(m[1]);
        }
    }
    // STALE 判定：barrel 未导出，但在包源码树内仍有声明 → 内部类型（INFO）；
    // 源码树内彻底消失 → 已删除（STALE，阻断）。
    const srcTree = [];
    const collectTs = (dir) => {
        if (!existsSync(dir)) return;
        for (const e of readdirSync(dir, { withFileTypes: true })) {
            const p = join(dir, e.name);
            if (e.isDirectory()) {
                collectTs(p);
            } else if (e.name.endsWith(".ts")) {
                srcTree.push(p);
            }
        }
    };
    collectTs(join(ROOT, "packages", pkgDir, "src"));
    const declaredInTree = (name) => {
        const re = new RegExp(
            `(?:export\\s+)?(?:interface|type|class|enum|function|const)\\s+${name}\\b`,
        );
        return srcTree.some((f) => re.test(readFileSync(f, "utf-8")));
    };
    for (const name of [...docH3].sort()) {
        if (codeApis.has(name)) continue;
        if (declaredInTree(name)) {
            console.log(
                `[INTERNAL] ${pkgLabel}: ${name} — 源码树内存在但未进公开 barrel，手写文档属深度覆盖`,
            );
            continue;
        }
        // 跨包共享文档：该符号是另一包的公开导出（如 adapter 类写在共享文档中）
        const sharedOwner = [...allPkgApis].find(
            ([other, entry]) => other !== pkgDir && entry.apis.has(name),
        );
        if (sharedOwner) {
            console.log(
                `[SHARED-DOC] ${pkgLabel}: ${name} — 实为 ${sharedOwner[1].scope} 的公开导出，见共享文档`,
            );
            continue;
        }
        console.log(`[STALE]  ${pkgLabel}: ${name} — API 文档中存在但代码中已删除`);
        hasIssue = true;
    }

    for (const [name, info] of [...codeApis.entries()].sort()) {
        if (!isLikelyApiName(name)) continue;
        const codeParams = extractCodeParams(info.src, name);
        if (!codeParams) continue;
        const docParams = extractDocParamsFromFiles(zhFiles, name);
        if (!docParams) continue;
        if (codeParams.length !== docParams.length) {
            console.log(
                `[SIGNATURE] ${pkgLabel}: ${name} — 参数个数不一致 (代码: ${codeParams.length}, 文档: ${docParams.length})`,
            );
            console.log(`    代码: ${codeParams.join(", ")}`);
            console.log(`    文档: ${docParams.join(", ")}`);
            hasIssue = true;
            continue;
        }
        for (let i = 0; i < codeParams.length; i++) {
            if (codeParams[i] !== docParams[i]) {
                console.log(
                    `[SIGNATURE] ${pkgLabel}: ${name} — 参数 #${i + 1} 名不一致 (代码: "${codeParams[i]}", 文档: "${docParams[i]}")`,
                );
                hasIssue = true;
            }
        }
    }
}

// ── CLI 命令覆盖 ────────────────────────────────────────────────
if (!targetPkg || targetPkg === "cli") {
    const cmds = collectCliCommands();
    for (const lang of LANGS) {
        const text = usrText("cli", lang);
        if (!text) continue;
        for (const cmd of [...cmds].sort()) {
            // 子命令以 "组 命令" 形式出现（如 image cleanup / analyze images / bundle pack），
            // 顶层命令以 `pack` / cmtx pack / pack <input> 形式出现
            const re = new RegExp(
                `\\b(image|analyze|bundle|file|section-numbers) ${cmd}\\b|\`${cmd}\\b|\\bcmtx ${cmd}\\b|\\b${cmd} <`,
            );
            if (!re.test(text)) {
                console.log(`[CLI] cli/${lang}: 命令 "${cmd}" 在 USR-002/README 中缺失`);
                hasIssue = true;
            }
        }
    }
}

// ── Bundle API 覆盖 ─────────────────────────────────────────────
if (!targetPkg) {
    const BUNDLE_APIS = [
        "pack",
        "unpack",
        "parseManifest",
        "serializeManifest",
        "generateManifest",
        "validateBundle",
        "inspectBundle",
        "uploadBundle",
    ];
    const haystack = ["zh-Hans", "en"]
        .map((lang) => {
            const files = [...apiDocFiles("asset", lang), ...apiDocFiles("storage", lang)];
            const usr = join(docDir("asset", lang), "README.md");
            if (existsSync(usr)) files.push(usr);
            const cliUsr = join(docDir("cli", lang), "USR-002-commands-reference.md");
            if (existsSync(cliUsr)) files.push(cliUsr);
            return files.map((f) => readFileSync(f, "utf-8")).join("\n");
        })
        .join("\n");
    for (const name of BUNDLE_APIS) {
        if (!new RegExp(`\`${name}\\b|\\b${name}\\b`).test(haystack)) {
            console.log(`[BUNDLE] ${name} — Bundle API 在 asset/storage/CLI 文档中缺失`);
            hasIssue = true;
        }
    }
}

if (!hasIssue) {
    console.log("[OK] 所有检查的包 API 文档与代码同步");
}
process.exit(hasIssue ? 1 : 0);
