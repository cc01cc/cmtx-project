export interface ClipboardReader {
    readImage(): Buffer;
}

export class NativeClipboardReader implements ClipboardReader {
    private mod: { getClipboardImageRaw: () => Buffer } | null = null;

    readImage(): Buffer {
        if (!this.mod) {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            this.mod = require("@teddyzhu/clipboard");
        }
        return this.mod!.getClipboardImageRaw();
    }
}

export class FakeClipboardReader implements ClipboardReader {
    constructor(private readonly image: Buffer) {}
    readImage(): Buffer {
        return this.image;
    }
}

let currentReader: ClipboardReader | undefined;

export function getClipboardReader(): ClipboardReader {
    if (!currentReader) {
        currentReader = new NativeClipboardReader();
    }
    return currentReader;
}

export function setClipboardReader(reader: ClipboardReader | undefined): void {
    currentReader = reader;
}
