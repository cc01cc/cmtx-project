import { beforeEach, describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import type { RemoteDraft, SyncStatus } from "@cmtx/remote";
import type { RemoteSession } from "../../../src/remote/session";
import {
    RemoteWorkspaceTreeProvider,
    STATUS_ICONS,
    STATUS_LABELS,
} from "../../../src/remote/tree";

/** 五态全覆盖（类型层面 Record 保证，运行时回归防漏改） */
const ALL_STATES: SyncStatus[] = ["synced", "local-ahead", "remote-ahead", "conflict", "deleted-remote"];

function sessionMock(overrides?: {
    documents?: Array<{ slug: string; etag?: string }>;
    drafts?: RemoteDraft[];
    draftStatus?: SyncStatus;
    docStatus?: SyncStatus;
}): RemoteSession {
    return {
        client: {
            listDocuments: vi.fn().mockResolvedValue({
                data: overrides?.documents ?? [],
                total: overrides?.documents?.length ?? 0,
                page: 1,
                size: 100,
            }),
        },
        listRemoteDrafts: vi.fn().mockResolvedValue(overrides?.drafts ?? []),
        classifyDocument: vi.fn().mockReturnValue(overrides?.docStatus ?? "remote-ahead"),
        classifyDraft: vi.fn().mockReturnValue(overrides?.draftStatus ?? "synced"),
        onDidChangeState: vi.fn(() => ({ dispose: vi.fn() })),
    } as unknown as RemoteSession;
}

describe("remote/tree：五态映射完整性", () => {
    it("STATUS_ICONS / STATUS_LABELS 覆盖全部五态", () => {
        for (const s of ALL_STATES) {
            expect(STATUS_ICONS[s], `icon for ${s}`).toBeTruthy();
            expect(STATUS_LABELS[s], `label for ${s}`).toBeTruthy();
        }
    });
});

describe("remote/tree：children 构建", () => {
    beforeEach(() => vi.clearAllMocks());

    it("未连接：placeholder 引导连接", async () => {
        const provider = new RemoteWorkspaceTreeProvider();
        const children = await provider.getChildren();
        expect(children).toHaveLength(1);
        expect(children[0].kind).toBe("placeholder");
        expect(children[0].command).toMatchObject({ command: "cmtx.remote.connect" });
    });

    it("根节点：Documents + Drafts 双分组", async () => {
        const provider = new RemoteWorkspaceTreeProvider();
        provider.setSession(sessionMock());
        const children = await provider.getChildren();
        expect(children.map((c) => c.kind)).toEqual(["group-documents", "group-drafts"]);
    });

    it("Documents 组：远端列表 + 五态 contextValue", async () => {
        const provider = new RemoteWorkspaceTreeProvider();
        provider.setSession(
            sessionMock({ documents: [{ slug: "2026-08/hello", etag: "r1-abc" }], docStatus: "synced" }),
        );
        await provider.reload();
        const groups = await provider.getChildren();
        const docs = await provider.getChildren(groups[0]);
        expect(docs).toHaveLength(1);
        expect(docs[0].label).toBe("2026-08/hello");
        expect(docs[0].contextValue).toBe("cmtx.remote.document.synced");
        expect(docs[0].id).toBe("document:2026-08/hello");
    });

    it("Drafts 组：payload.title 作标签 + 冲突态着色", async () => {
        const draft: RemoteDraft = {
            draftId: 7,
            revision: 3,
            etag: "r3-deadbeef",
            targetPostSlug: "2026-08/hello",
            payload: { title: "草稿标题", body: "x" },
        };
        const provider = new RemoteWorkspaceTreeProvider();
        provider.setSession(sessionMock({ drafts: [draft], draftStatus: "conflict" }));
        await provider.reload();
        const groups = await provider.getChildren();
        const drafts = await provider.getChildren(groups[1]);
        expect(drafts).toHaveLength(1);
        expect(drafts[0].label).toBe("草稿标题");
        expect(drafts[0].contextValue).toBe("cmtx.remote.draft.conflict");
        expect(drafts[0].tooltip).toContain("2026-08/hello");
        const icon = drafts[0].iconPath as { id: string; color?: { id: string } };
        expect(icon.id).toBe("warning");
        expect(icon.color?.id).toBe("list.warningForeground");
    });

    it("空列表：hint 节点", async () => {
        const provider = new RemoteWorkspaceTreeProvider();
        provider.setSession(sessionMock());
        await provider.reload();
        const groups = await provider.getChildren();
        const docs = await provider.getChildren(groups[0]);
        const drafts = await provider.getChildren(groups[1]);
        expect(docs[0].kind).toBe("placeholder");
        expect(drafts[0].kind).toBe("placeholder");
    });

    it("会话状态事件触发刷新", async () => {
        const session = sessionMock();
        let listener: (() => void) | undefined;
        (session.onDidChangeState as unknown as ReturnType<typeof vi.fn>).mockImplementation(
            (cb: () => void) => {
                listener = cb;
                return { dispose: vi.fn() };
            },
        );
        const provider = new RemoteWorkspaceTreeProvider();
        const refreshed = vi.fn();
        provider.onDidChangeTreeData(refreshed);
        provider.setSession(session);
        listener!();
        expect(refreshed).toHaveBeenCalled();
    });
});
