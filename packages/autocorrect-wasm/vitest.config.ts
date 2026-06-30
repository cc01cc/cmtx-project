import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        setupFiles: ["tests/vitest.setup.ts"],
        coverage: {
            provider: "v8",
            reporter: ["text", "json", "html"],
            exclude: [
                "node_modules/",
                "dist/",
                "tests/",
                "**/*.d.ts",
                "**/*.test.ts",
                "vitest.config.ts",
            ],
        },
    },
});
