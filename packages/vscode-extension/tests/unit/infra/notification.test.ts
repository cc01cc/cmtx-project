import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import {
    showError,
    showWarning,
    showInfo,
    confirm,
    showQuickPick,
} from "../../../src/infra/notification";

const mockLogger = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
};

vi.mock("../../../src/infra/unified-logger", () => ({
    getUnifiedLogger: vi.fn(() => mockLogger),
    getModuleLogger: vi.fn(() => mockLogger),
}));

describe("showError", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(vscode.window.showErrorMessage).mockResolvedValue(undefined);
    });

    it("should call showErrorMessage with message", async () => {
        await showError("Something went wrong");
        expect(vscode.window.showErrorMessage).toHaveBeenCalledWith("Something went wrong", {
            modal: false,
        });
    });

    it("should return selected item", async () => {
        vi.mocked(vscode.window.showErrorMessage).mockResolvedValue("Retry");
        const result = await showError("Error", ["Retry", "Cancel"]);
        expect(result).toBe("Retry");
    });

    it("should log error", async () => {
        await showError("Test error");
        expect(mockLogger.error).toHaveBeenCalledWith("Test error");
    });

    it("should use custom logMessage when provided", async () => {
        await showError("Display message", undefined, { logMessage: "Internal details" });
        expect(mockLogger.error).toHaveBeenCalledWith("Internal details");
        expect(vscode.window.showErrorMessage).toHaveBeenCalledWith("Display message", {
            modal: false,
        });
    });

    it("should support modal option", async () => {
        await showError("Modal error", ["OK"], { modal: true });
        expect(vscode.window.showErrorMessage).toHaveBeenCalledWith(
            "Modal error",
            { modal: true },
            "OK",
        );
    });
});

describe("showWarning", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (vscode.window as any).showWarningMessage = vi.fn().mockResolvedValue(undefined);
    });

    it("should call showWarningMessage with message", async () => {
        await showWarning("Warning message");
        expect(vscode.window.showWarningMessage).toHaveBeenCalledWith("Warning message", {
            modal: false,
        });
    });

    it("should return selected item", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Proceed");
        const result = await showWarning("Warning", ["Proceed", "Cancel"]);
        expect(result).toBe("Proceed");
    });

    it("should log warning", async () => {
        await showWarning("Test warning");
        expect(mockLogger.warn).toHaveBeenCalledWith("Test warning");
    });
});

describe("showInfo", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(vscode.window.showInformationMessage).mockResolvedValue(undefined);
    });

    it("should call showInformationMessage with message", async () => {
        await showInfo("Info message");
        expect(vscode.window.showInformationMessage).toHaveBeenCalledWith("Info message", {
            modal: false,
        });
    });

    it("should return selected item", async () => {
        vi.mocked(vscode.window.showInformationMessage).mockResolvedValue("OK");
        const result = await showInfo("Info", ["OK"]);
        expect(result).toBe("OK");
    });

    it("should log info", async () => {
        await showInfo("Test info");
        expect(mockLogger.info).toHaveBeenCalledWith("Test info");
    });
});

describe("confirm", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (vscode.window as any).showWarningMessage = vi.fn().mockResolvedValue(undefined);
    });

    it("should return true when user confirms", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Yes");
        const result = await confirm("Confirm?", "Yes");
        expect(result).toBe(true);
    });

    it("should return false when user cancels", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Cancel");
        const result = await confirm("Confirm?", "Yes");
        expect(result).toBe(false);
    });

    it("should return false when dialog is dismissed", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue(undefined as any);
        const result = await confirm("Confirm?");
        expect(result).toBe(false);
    });

    it("should use default confirm label", async () => {
        await confirm("Sure?");
        expect(vscode.window.showWarningMessage).toHaveBeenCalledWith(
            "Sure?",
            { modal: false },
            "Yes",
            "Cancel",
        );
    });

    it("should log confirmation result", async () => {
        vi.mocked(vscode.window.showWarningMessage).mockResolvedValue("Confirm");
        await confirm("Sure?", "Confirm");
        expect(mockLogger.info).toHaveBeenCalledWith("User confirmed: true");
    });
});

describe("showQuickPick", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (vscode.window as any).showQuickPick = vi.fn().mockResolvedValue(undefined);
    });

    it("should call showQuickPick with items and placeholder", async () => {
        await showQuickPick("Select an option", ["A", "B"]);
        expect(vscode.window.showQuickPick).toHaveBeenCalledWith(["A", "B"], {
            placeHolder: "Select an option",
            ignoreFocusOut: true,
        });
    });

    it("should return selected item", async () => {
        vi.mocked(vscode.window.showQuickPick).mockResolvedValue("B");
        const result = await showQuickPick("Pick", ["A", "B", "C"]);
        expect(result).toBe("B");
    });

    it("should return undefined when cancelled", async () => {
        vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined);
        const result = await showQuickPick("Pick", ["A", "B"]);
        expect(result).toBeUndefined();
    });

    it("should log selection", async () => {
        vi.mocked(vscode.window.showQuickPick).mockResolvedValue("A");
        await showQuickPick("Pick", ["A", "B"]);
        expect(mockLogger.info).toHaveBeenCalledWith("User selected: A");
    });

    it("should log cancellation", async () => {
        vi.mocked(vscode.window.showQuickPick).mockResolvedValue(undefined);
        await showQuickPick("Pick", ["A", "B"]);
        expect(mockLogger.info).toHaveBeenCalledWith("User selected: (cancelled)");
    });
});
