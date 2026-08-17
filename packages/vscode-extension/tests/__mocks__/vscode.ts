import { vi } from "vitest";

const mockCommands = {
    executeCommand: vi.fn().mockResolvedValue(undefined),
    registerCommand: vi.fn(),
};

const mockWindow = {
    showErrorMessage: vi.fn(),
    showInformationMessage: vi.fn(),
    showWarningMessage: vi.fn(),
    showQuickPick: vi.fn(),
    showInputBox: vi.fn(),
    createOutputChannel: vi.fn(() => ({
        appendLine: vi.fn(),
        show: vi.fn(),
        dispose: vi.fn(),
    })),
    createStatusBarItem: vi.fn(() => ({
        text: "",
        tooltip: "",
        command: undefined as unknown,
        backgroundColor: undefined as unknown,
        show: vi.fn(),
        dispose: vi.fn(),
    })),
    registerTreeDataProvider: vi.fn(() => ({ dispose: vi.fn() })),
    showTextDocument: vi.fn(),
    activeTextEditor: undefined as unknown,
};

const mockFileSystemWatcher = {
    onDidChange: vi.fn(),
    onDidCreate: vi.fn(),
    onDidDelete: vi.fn(),
    dispose: vi.fn(),
};

const mockWorkspace = {
    getConfiguration: vi.fn(() => ({
        get: vi.fn((key: string, defaultValue: unknown) => defaultValue),
        update: vi.fn().mockResolvedValue(undefined),
    })),
    onDidChangeConfiguration: vi.fn(),
    onDidChangeTextDocument: vi.fn(() => ({ dispose: vi.fn() })),
    openTextDocument: vi.fn(),
    workspaceFolders: undefined as unknown,
    createFileSystemWatcher: vi.fn(() => mockFileSystemWatcher),
    textDocuments: [] as unknown[],
    fs: {
        delete: vi.fn().mockResolvedValue(undefined),
    },
};

const mockUri = {
    parse: vi.fn((str: string) => ({ toString: () => str })),
    file: vi.fn((path: string) => ({ fsPath: path, toString: () => `file://${path}` })),
};

const mockEnv = {
    openExternal: vi.fn().mockResolvedValue(true),
};

const mockLanguages = {
    registerCodeActionsProvider: vi.fn(() => ({ dispose: vi.fn() })),
    registerDocumentPasteEditProvider: vi.fn(() => ({ dispose: vi.fn() })),
};

const ExtensionMode = {
    Production: 1,
    Development: 2,
    Test: 3,
};

const ConfigurationTarget = {
    Global: 1,
    Workspace: 2,
    WorkspaceFolder: 3,
};

const StatusBarAlignment = {
    Left: 1,
    Right: 2,
};

const TreeItemCollapsibleState = {
    None: 0,
    Collapsed: 1,
    Expanded: 2,
};

class ThemeColor {
    constructor(public id: string) {}
}

class ThemeIcon {
    constructor(
        public id: string,
        public color?: ThemeColor,
    ) {}
}

class TreeItem {
    label?: string;
    id?: string;
    contextValue?: string;
    description?: string | boolean;
    tooltip?: string;
    iconPath?: unknown;
    command?: unknown;
    collapsibleState?: number;
    constructor(
        label: string,
        collapsibleState?: number,
    ) {
        this.label = label;
        this.collapsibleState = collapsibleState;
    }
}

class EventEmitter<T> {
    private listeners: Array<(e: T) => void> = [];
    event = (listener: (e: T) => void) => {
        this.listeners.push(listener);
        return { dispose: vi.fn() };
    };
    fire(data: T): void {
        for (const l of this.listeners) l(data);
    }
    dispose(): void {
        this.listeners = [];
    }
}

class DocumentDropOrPasteEditKind {
    static Empty = new DocumentDropOrPasteEditKind();
    append(...parts: string[]): DocumentDropOrPasteEditKind {
        return new DocumentDropOrPasteEditKind([...this.parts, ...parts]);
    }
    private constructor(private parts: string[] = []) {}
}

class DocumentPasteEdit {
    constructor(
        public insertText: string,
        public label?: string,
        public kind?: DocumentDropOrPasteEditKind,
    ) {}
}

export const commands = mockCommands;
export const window = mockWindow;
export const workspace = mockWorkspace;
export const Uri = mockUri;
export const env = mockEnv;
export const languages = mockLanguages;
export {
    ConfigurationTarget,
    DocumentDropOrPasteEditKind,
    DocumentPasteEdit,
    EventEmitter,
    ExtensionMode,
    StatusBarAlignment,
    ThemeColor,
    ThemeIcon,
    TreeItem,
    TreeItemCollapsibleState,
};

export class RelativePattern {
    base: string;
    pattern: string;
    constructor(base: string, pattern: string) {
        this.base = base;
        this.pattern = pattern;
    }
}

export default {
    commands: mockCommands,
    window: mockWindow,
    workspace: mockWorkspace,
    Uri: mockUri,
    env: mockEnv,
    languages: mockLanguages,
    ConfigurationTarget,
    DocumentDropOrPasteEditKind,
    DocumentPasteEdit,
    EventEmitter,
    ExtensionMode,
    StatusBarAlignment,
    ThemeColor,
    ThemeIcon,
    TreeItem,
    TreeItemCollapsibleState,
};
