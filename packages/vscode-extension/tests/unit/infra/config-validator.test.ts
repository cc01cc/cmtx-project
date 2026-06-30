import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import { ValidationResult } from "@cmtx/asset/config";
import { showConfigValidationErrors } from "../../../src/infra/config-validator";

vi.mock("../../../src/infra/unified-logger", () => ({
    getUnifiedLogger: vi.fn(() => ({
        error: vi.fn(),
        warn: vi.fn(),
        info: vi.fn(),
        debug: vi.fn(),
    })),
    getModuleLogger: vi.fn(() => ({
        error: vi.fn(),
        warn: vi.fn(),
        info: vi.fn(),
        debug: vi.fn(),
    })),
}));

describe("showConfigValidationErrors", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (vscode.window as any).showWarningMessage = vi.fn().mockResolvedValue(undefined);
        vi.mocked(vscode.commands.executeCommand).mockResolvedValue(undefined);
    });

    it("should not show anything when there are no errors", async () => {
        const result = new ValidationResult([]);
        await showConfigValidationErrors(result);
        expect(vscode.window.showWarningMessage).not.toHaveBeenCalled();
    });

    it("should show warning with error and warning counts", async () => {
        const errors = [
            { path: "version", message: "Version is required", severity: "error" as const },
            {
                path: "storages.default.adapter",
                message: "Adapter required",
                severity: "error" as const,
            },
            {
                path: "presignedUrls.expire",
                message: "Expire too short",
                severity: "warning" as const,
            },
        ];
        const result = new ValidationResult(errors);
        await showConfigValidationErrors(result);

        expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
            expect.stringContaining("2 errors and 1 warnings"),
            { modal: false },
            "[ERROR] version",
            "[ERROR] storages.default.adapter",
            "[WARNING] presignedUrls.expire",
        );
    });

    it("should show detail and open config edit when user selects error", async () => {
        vi.mocked(vscode.window.showWarningMessage)
            .mockResolvedValueOnce("[ERROR] version")
            .mockResolvedValueOnce("Edit Config");

        const errors = [
            { path: "version", message: "Version is required", severity: "error" as const },
        ];
        const result = new ValidationResult(errors);
        await showConfigValidationErrors(result);

        expect(vscode.commands.executeCommand).toHaveBeenCalledWith("cmtx.configEdit");
    });

    it("should not open config edit when user dismisses detail", async () => {
        vi.mocked(vscode.window.showWarningMessage)
            .mockResolvedValueOnce("[ERROR] version")
            .mockResolvedValueOnce("Dismiss");

        const errors = [
            { path: "version", message: "Version is required", severity: "error" as const },
        ];
        const result = new ValidationResult(errors);
        await showConfigValidationErrors(result);

        expect(vscode.commands.executeCommand).not.toHaveBeenCalled();
    });

    it("should not open config edit when user cancels the first picker", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue(undefined);

        const errors = [
            { path: "version", message: "Version is required", severity: "error" as const },
        ];
        const result = new ValidationResult(errors);
        await showConfigValidationErrors(result);

        expect(vscode.commands.executeCommand).not.toHaveBeenCalled();
    });
});
