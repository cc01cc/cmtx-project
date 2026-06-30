import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        globals: true,
        environment: "node",
        include: ["tests/**/*.test.ts"],
        exclude: ["**/node_modules/**", "**/dist/**"],
        testTimeout: 30000,
        setupFiles: [],
        coverage: {
            provider: "v8",
            reporter: ["text", "json", "html"],
            exclude: ["**/node_modules/**", "**/dist/**", "**/*.d.ts"],
            // MCP STDIO 服务器架构约束：服务器通过 stdin/stdout 通信，
            // 协议循环 (for await...process.stdin)、handler 中的文件 I/O
            // 需要完整子进程才能覆盖。vitest v8 coverage 不追踪子进程。
            // 这些路径由 tests/integration/*.test.ts 通过真实子进程测试覆盖，
            // 但运行时不纳入同一进程覆盖率统计。
            // 覆盖率统计仅反映 unit test 覆盖的纯工具函数 + rule-adapter。
            thresholds: {
                lines: 15,
                functions: 20,
                statements: 15,
            },
        },
    },
});
