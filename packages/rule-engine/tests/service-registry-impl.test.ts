import { describe, expect, it, vi } from "vitest";
import {
    ServiceRegistryImpl,
    createServiceRegistry,
} from "../src/rules/services/service-registry-impl.js";
import type { Service } from "../src/rules/service-registry.js";

describe("ServiceRegistryImpl", () => {
    it("should register and retrieve a service", () => {
        const registry = new ServiceRegistryImpl();
        const service: Service = { id: "test" };
        registry.register(service);
        expect(registry.get("test")).toBe(service);
    });

    it("should return undefined for unregistered service", () => {
        const registry = new ServiceRegistryImpl();
        expect(registry.get("nonexistent")).toBeUndefined();
    });

    it("should check if service exists", () => {
        const registry = new ServiceRegistryImpl();
        registry.register({ id: "svc" });
        expect(registry.has("svc")).toBe(true);
        expect(registry.has("missing")).toBe(false);
    });

    it("should return all registered IDs", () => {
        const registry = new ServiceRegistryImpl();
        registry.register({ id: "a" });
        registry.register({ id: "b" });
        registry.register({ id: "c" });
        expect(registry.getAllIds()).toEqual(["a", "b", "c"]);
    });

    it("should throw on duplicate registration", () => {
        const registry = new ServiceRegistryImpl();
        registry.register({ id: "dup" });
        expect(() => registry.register({ id: "dup" })).toThrow("already registered");
    });

    it("should clear all services", () => {
        const registry = new ServiceRegistryImpl();
        registry.register({ id: "a" });
        registry.register({ id: "b" });
        registry.clear();
        expect(registry.getAllIds()).toEqual([]);
        expect(registry.get("a")).toBeUndefined();
    });

    it("should call initialize on all services", async () => {
        const registry = new ServiceRegistryImpl();
        const initA = vi.fn();
        const initB = vi.fn();
        registry.register({ id: "a", initialize: initA });
        registry.register({ id: "b", initialize: initB });

        await registry.initializeAll();

        expect(initA).toHaveBeenCalledWith(undefined);
        expect(initB).toHaveBeenCalledWith(undefined);
    });

    it("should call dispose on all services", async () => {
        const registry = new ServiceRegistryImpl();
        const disposeA = vi.fn();
        const disposeB = vi.fn();
        registry.register({ id: "a", dispose: disposeA });
        registry.register({ id: "b", dispose: disposeB });

        await registry.disposeAll();

        expect(disposeA).toHaveBeenCalled();
        expect(disposeB).toHaveBeenCalled();
    });

    it("should skip initialize/dispose if not defined", async () => {
        const registry = new ServiceRegistryImpl();
        registry.register({ id: "no-init" });
        registry.register({ id: "no-dispose" });

        await expect(registry.initializeAll()).resolves.toBeUndefined();
        await expect(registry.disposeAll()).resolves.toBeUndefined();
    });

    it("should return typed service", () => {
        interface MyService extends Service {
            readonly id: "my-svc";
            doWork(): string;
        }
        const registry = new ServiceRegistryImpl();
        const mySvc: MyService = { id: "my-svc", doWork: () => "done" };
        registry.register(mySvc);
        const retrieved = registry.get<MyService>("my-svc");
        expect(retrieved?.doWork()).toBe("done");
    });
});

describe("createServiceRegistry", () => {
    it("should create a ServiceRegistryImpl instance", () => {
        const registry = createServiceRegistry();
        expect(registry).toBeInstanceOf(ServiceRegistryImpl);
        registry.register({ id: "svc" });
        expect(registry.has("svc")).toBe(true);
    });
});
