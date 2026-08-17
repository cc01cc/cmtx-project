import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import { RemoteApiError } from "@cmtx/remote";
import type { RemoteSession } from "../../../src/remote/session";
import { AutoSaveController } from "../../../src/remote/auto-save";

const DRAFT_DIR = "H:/ws/.cmtx/remote/abcd1234/workspace/drafts";

function sessionMock(): RemoteSession {
    return {
        store: { dir: "H:/ws/.cmtx/remote/abcd1234" },
        pushDraft: vi.fn().mockResolvedValue({ draftId: 1, revision: 2 }),
    } as unknown as RemoteSession;
}

/** 捕获 onDidChangeTextDocument 回调 */
function captureChangeListener(): (e: unknown) => void {
    const mock = vi.mocked(vscode.workspace.onDidChangeTextDocument);
    const last = mock.mock.calls.at(-1)?.[0] as (e: unknown) => void;
    return last;
}

function changeEvent(fsPath: string, text: string) {
    return {
        document: {
            uri: { scheme: "file", fsPath, toString: () => `file://${fsPath}` },
            languageId: "markdown",
            getText: () => text,
        },
        contentChanges: [{}],
    };
}

describe("remote/auto-save", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => def),
        } as never);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("draftIdOfPath：仅 drafts 工作区目录内 .md 文件", () => {
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(sessionMock());
        expect(controller.draftIdOfPath(`${DRAFT_DIR}/12.md`)).toBe("12");
        expect(controller.draftIdOfPath(`${DRAFT_DIR}\\12.md`)).toBe("12"); // Windows 反斜杠
        expect(controller.draftIdOfPath("H:/ws/other/12.md")).toBeNull();
        expect(controller.draftIdOfPath(`${DRAFT_DIR}/12.txt`)).toBeNull();
        expect(controller.draftIdOfPath(`${DRAFT_DIR}/sub/12.md`)).toBe("sub/12"); // 子目录仍匹配前缀语义（同名去重由服务端保证）
        controller.dispose();
    });

    it("debounce：连续变更只触发一次保存", async () => {
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        const path = `${DRAFT_DIR}/12.md`;
        onChange(changeEvent(path, "v1"));
        vi.advanceTimersByTime(1000);
        onChange(changeEvent(path, "v2"));
        vi.advanceTimersByTime(1000);
        onChange(changeEvent(path, "v3"));
        await vi.advanceTimersByTimeAsync(2000);

        expect(session.pushDraft).toHaveBeenCalledTimes(1);
        expect(session.pushDraft).toHaveBeenCalledWith("12", "v3");
        controller.dispose();
    });

    it("409 冲突：转 ConflictHandler，不自动重试", async () => {
        const session = sessionMock();
        vi.mocked(session.pushDraft).mockRejectedValue(new RemoteApiError(409, "conflict", "mismatch"));
        const onConflict = vi.fn();
        const controller = new AutoSaveController(onConflict);
        controller.setSession(session);
        const onChange = captureChangeListener();

        onChange(changeEvent(`${DRAFT_DIR}/12.md`, "text"));
        await vi.advanceTimersByTimeAsync(2000);

        expect(onConflict).toHaveBeenCalledWith("12", expect.objectContaining({ code: "conflict" }));
        expect(session.pushDraft).toHaveBeenCalledTimes(1);
        controller.dispose();
    });

    it("remote.autoSave=false 时不保存", async () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.autoSave" ? false : def)),
        } as never);
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        onChange(changeEvent(`${DRAFT_DIR}/12.md`, "text"));
        await vi.advanceTimersByTimeAsync(5000);
        expect(session.pushDraft).not.toHaveBeenCalled();
        controller.dispose();
    });

    it("非 drafts 目录文件不保存", async () => {
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        onChange(changeEvent("H:/ws/regular.md", "text"));
        await vi.advanceTimersByTimeAsync(5000);
        expect(session.pushDraft).not.toHaveBeenCalled();
        controller.dispose();
    });

    it("空 contentChanges（纯光标/保存事件）不触发", async () => {
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        const e = changeEvent(`${DRAFT_DIR}/12.md`, "text");
        onChange({ ...e, contentChanges: [] });
        await vi.advanceTimersByTimeAsync(5000);
        expect(session.pushDraft).not.toHaveBeenCalled();
        controller.dispose();
    });

    it("自定义 delay（remote.autoSaveDelayMs）", async () => {
        vi.mocked(vscode.workspace.getConfiguration).mockReturnValue({
            get: vi.fn((key: string, def: unknown) => (key === "remote.autoSaveDelayMs" ? 5000 : def)),
        } as never);
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        onChange(changeEvent(`${DRAFT_DIR}/12.md`, "text"));
        await vi.advanceTimersByTimeAsync(2000);
        expect(session.pushDraft).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(3000);
        expect(session.pushDraft).toHaveBeenCalledTimes(1);
        controller.dispose();
    });

    it("setSession(null)：清空待保存定时器", async () => {
        const session = sessionMock();
        const controller = new AutoSaveController(vi.fn());
        controller.setSession(session);
        const onChange = captureChangeListener();

        onChange(changeEvent(`${DRAFT_DIR}/12.md`, "text"));
        controller.setSession(null);
        await vi.advanceTimersByTimeAsync(5000);
        expect(session.pushDraft).not.toHaveBeenCalled();
        controller.dispose();
    });
});
