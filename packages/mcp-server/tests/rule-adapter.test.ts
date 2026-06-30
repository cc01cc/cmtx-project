import { describe, expect, it } from "vitest";
import { createRuleEngineAdapter } from "../src/rules/rule-adapter.js";

describe("RuleEngineAdapter", () => {
    it("should create adapter via createRuleEngineAdapter", async () => {
        const adapter = await createRuleEngineAdapter();
        expect(adapter).toBeDefined();
    });

    it("should have a non-null engine", async () => {
        const adapter = await createRuleEngineAdapter();
        const engine = adapter.getEngine();
        expect(engine).toBeDefined();
    });

    it("should have a non-null registry", async () => {
        const adapter = await createRuleEngineAdapter();
        const registry = adapter.getRegistry();
        expect(registry).toBeDefined();
    });

    it("should create with getEngine returning an object with executeRule method", async () => {
        const adapter = await createRuleEngineAdapter();
        const engine = adapter.getEngine();
        expect(typeof engine.executeRule).toBe("function");
    });

    it("should register service via configureStorage accepts undefined options", async () => {
        const adapter = await createRuleEngineAdapter();
        expect(() => adapter.configureStorage({} as never)).not.toThrow();
    });
});
