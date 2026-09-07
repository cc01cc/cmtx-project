import { describe, expect, it, onTestFailed } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

function startServer(envExtra?: Record<string, string>): {
    proc: ChildProcess;
    readLine: () => Promise<string>;
} {
    const env = { ...process.env, CMTX_MCP_DEBUG: "false", ...envExtra };
    const proc = spawn("node", [join(import.meta.dirname, "../../dist/server.mjs")], {
        stdio: ["pipe", "pipe", "pipe"],
        env,
    });

    let buf = "";
    const readLine = (): Promise<string> => {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("Read timeout")), 15000);
            const onData = (chunk: Buffer) => {
                buf += chunk.toString();
                const idx = buf.indexOf("\n");
                if (idx >= 0) {
                    const line = buf.slice(0, idx);
                    buf = buf.slice(idx + 1);
                    clearTimeout(timeout);
                    proc.stdout!.removeListener("data", onData);
                    resolve(line);
                }
            };
            proc.stdout!.on("data", onData);
            proc.on("close", () => {
                clearTimeout(timeout);
                reject(new Error("Process closed"));
            });
        });
    };

    return { proc, readLine };
}

function sendJson(proc: ChildProcess, obj: unknown): void {
    proc.stdin!.write(`${JSON.stringify(obj)}\n`);
}

describe("MCP Server integration", () => {
    it("should start and return tools list", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        const line = await readLine();
        const msg = JSON.parse(line);

        expect(msg.jsonrpc).toBe("2.0");
        expect(msg.result).toBeDefined();
        expect(msg.result.tools).toBeInstanceOf(Array);
        expect(msg.result.tools.length).toBeGreaterThan(0);

        proc.kill();
    });

    it("should return error for unknown tool name", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 1,
            method: "tools.call",
            params: { name: "nonexistent.tool", arguments: {} },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(1);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);
        expect(msg.error.message).toContain("Unknown tool");

        proc.kill();
    });

    it("should return error for missing tool name", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 2,
            method: "tools.call",
            params: { arguments: {} },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(2);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);
        expect(msg.error.message).toContain("Missing tool name");

        proc.kill();
    });

    it("should return error for invalid JSON", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        proc.stdin!.write("not json\n");

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);
        expect(msg.error.message).toContain("Invalid JSON");

        proc.kill();
    });

    it("should return error for unknown method", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 3,
            method: "unknown.method",
            params: {},
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(3);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);
        expect(msg.error.message).toContain("Unknown method");

        proc.kill();
    });

    it("should run scan.analyze with existing directory", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-integration-"));
        writeFileSync(join(tmpDir, "test.md"), "# Hello World");
        writeFileSync(join(tmpDir, "test.png"), "fake-png-data");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 5,
            method: "tools.call",
            params: { name: "scan.analyze", arguments: { searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(5);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.totalCount).toBe("number");

        proc.kill();
    });

    it("should return error for handler with missing params", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });

        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 6,
            method: "tools.call",
            params: { name: "find.filesReferencingImage", arguments: {} },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(6);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);

        proc.kill();
    });

    it("should run scan.fileRefs with existing directory", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        writeFileSync(join(tmpDir, "test.md"), "![alt](image.png)");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 10,
            method: "tools.call",
            params: { name: "scan.fileRefs", arguments: { searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(10);
        expect(msg.result).toBeDefined();
        expect(Array.isArray(msg.result.files)).toBe(true);
        expect(typeof msg.result.total).toBe("number");

        proc.kill();
    });

    it("should handle file.upload with no storage configured", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "![alt](image.png)");

        const { proc, readLine } = startServer({
            CMTX_ALIYUN_ACCESS_KEY_ID: "",
            CMTX_ALIYUN_ACCESS_KEY_SECRET: "",
            CMTX_ALIYUN_BUCKET: "",
        });
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 11,
            method: "tools.call",
            params: { name: "file.upload", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(11);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4500);

        proc.kill();
    });

    it("should handle file.download with no remote refs", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "# Hello World");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 12,
            method: "tools.call",
            params: { name: "file.download", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(12);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.succeeded).toBe("number");
        expect(typeof msg.result.failed).toBe("number");
        expect(typeof msg.result.skipped).toBe("number");

        proc.kill();
    });

    it("should handle file.delete with valid file", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "# Hello World");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 13,
            method: "tools.call",
            params: { name: "file.delete", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(13);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.deleted).toBe("number");

        proc.kill();
    });

    it("should run upload.preview with existing directory", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        writeFileSync(join(tmpDir, "test.png"), "fake-png-data");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 14,
            method: "tools.call",
            params: { name: "upload.preview", arguments: { searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(14);
        expect(msg.result).toBeDefined();
        expect(Array.isArray(msg.result.preview)).toBe(true);
        expect(msg.result.totals).toBeDefined();
        expect(typeof msg.result.totals.toReplace).toBe("number");

        proc.kill();
    });

    it("should handle upload.run with missing credentials", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        writeFileSync(join(tmpDir, "test.png"), "fake-png-data");

        const { proc, readLine } = startServer({
            CMTX_ALIYUN_ACCESS_KEY_ID: "",
            CMTX_ALIYUN_ACCESS_KEY_SECRET: "",
            CMTX_ALIYUN_BUCKET: "",
        });
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 15,
            method: "tools.call",
            params: { name: "upload.run", arguments: { searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(15);
        expect(msg.error).toBeDefined();
        expect(msg.error.message).toContain("Missing cloud credentials");

        proc.kill();
    });

    it("should run transfer.analyze with existing file", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "![](https://example.com/image.png)");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 16,
            method: "tools.call",
            params: { name: "transfer.analyze", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(16);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.total).toBe("number");
        expect(typeof msg.result.matched).toBe("number");
        expect(Array.isArray(msg.result.images)).toBe(true);

        proc.kill();
    });

    it("should handle transfer.execute with missing credentials", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "![](https://example.com/image.png)");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 17,
            method: "tools.call",
            params: { name: "transfer.execute", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(17);
        expect(msg.error).toBeDefined();
        expect(msg.error.message).toContain("Missing");

        proc.kill();
    });

    it("should run transfer.preview with existing file", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const filePath = join(tmpDir, "test.md");
        writeFileSync(filePath, "![](https://example.com/image.png)");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 18,
            method: "tools.call",
            params: { name: "transfer.preview", arguments: { filePath } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(18);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.total).toBe("number");
        expect(Array.isArray(msg.result.preview)).toBe(true);

        proc.kill();
    });

    it("should return error for find.referenceDetails with missing params", async () => {
        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 19,
            method: "tools.call",
            params: { name: "find.referenceDetails", arguments: {} },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(19);
        expect(msg.error).toBeDefined();
        expect(msg.error.code).toBe(4400);

        proc.kill();
    });

    it("should handle delete.image with valid image", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        const imagePath = join(tmpDir, "test.png");
        writeFileSync(imagePath, "fake-png-data");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 20,
            method: "tools.call",
            params: { name: "delete.image", arguments: { imagePath, searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(20);
        expect(msg.result).toBeDefined();
        expect("deleted" in msg.result).toBe(true);
        expect("success" in msg.result).toBe(true);

        proc.kill();
    });

    it("should run cleanup.images with existing directory", async () => {
        const tmpDir = mkdtempSync(join(tmpdir(), "mcp-test-"));
        writeFileSync(join(tmpDir, "test.png"), "fake-png-data");

        const { proc, readLine } = startServer();
        onTestFailed(() => {
            proc.kill();
        });
        await readLine();

        sendJson(proc, {
            jsonrpc: "2.0",
            id: 21,
            method: "tools.call",
            params: { name: "cleanup.images", arguments: { searchDir: tmpDir } },
        });

        const line = await readLine();
        const msg = JSON.parse(line);
        expect(msg.id).toBe(21);
        expect(msg.result).toBeDefined();
        expect(typeof msg.result.totalOrphans).toBe("number");
        expect(typeof msg.result.deletedCount).toBe("number");

        proc.kill();
    });
});
