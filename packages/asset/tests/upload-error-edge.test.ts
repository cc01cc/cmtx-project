import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderReplacementText } from "../src/upload/batch-upload.js";
import type { ImageMatch } from "@cmtx/core";

function makeImageMatch(overrides?: Partial<ImageMatch>): ImageMatch {
    return {
        type: "local",
        src: "./images/photo.png",
        alt: "Photo",
        raw: "![Photo](./images/photo.png)",
        syntax: "md",
        refType: "image",
        title: undefined,
        width: undefined,
        height: undefined,
        ...overrides,
    };
}

describe("renderReplacementText edge cases", () => {
    it("should render HTML format", () => {
        const image = makeImageMatch();
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            undefined,
            "html",
        );
        expect(result).toBe('<img src="https://cdn.example.com/photo.png" alt="Photo">');
    });

    it("should render HTML format with title", () => {
        const image = makeImageMatch({ title: "My Photo" });
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            undefined,
            "html",
        );
        expect(result).toBe(
            '<img src="https://cdn.example.com/photo.png" alt="Photo" title="My Photo">',
        );
    });

    it("should render HTML format with width and height", () => {
        const image = makeImageMatch({ width: "200", height: "150" });
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            undefined,
            "html",
        );
        expect(result).toBe(
            '<img src="https://cdn.example.com/photo.png" alt="Photo" width="200" height="150">',
        );
    });

    it("should render markdown format with title", () => {
        const image = makeImageMatch({ title: "My Photo" });
        const result = renderReplacementText(image, {
            cloudUrl: "https://cdn.example.com/photo.png",
            variables: {},
        });
        expect(result).toBe('![Photo](https://cdn.example.com/photo.png "My Photo")');
    });

    it("should use custom src template field", () => {
        const image = makeImageMatch();
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            { fields: { src: "{cloudSrc}?w=800" } },
        );
        expect(result).toBe("![Photo](https://cdn.example.com/photo.png?w=800)");
    });

    it("should use custom alt template field", () => {
        const image = makeImageMatch();
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            { fields: { src: "{cloudSrc}", alt: "{originalAlt}-uploaded" } },
        );
        expect(result).toBe("![Photo-uploaded](https://cdn.example.com/photo.png)");
    });

    it("should use custom title template field", () => {
        const image = makeImageMatch();
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            { fields: { src: "{cloudSrc}", title: "Uploaded {originalSrc}" } },
        );
        expect(result).toBe(
            '![Photo](https://cdn.example.com/photo.png "Uploaded ./images/photo.png")',
        );
    });

    it("should include context variables in render", () => {
        const image = makeImageMatch();
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: { width: "800" } },
            { fields: { src: "{cloudSrc}?w={width}" } },
        );
        expect(result).toBe("![Photo](https://cdn.example.com/photo.png?w=800)");
    });

    it("should use original alt when no alt template", () => {
        const image = makeImageMatch({ alt: "" });
        const result = renderReplacementText(
            image,
            { cloudUrl: "https://cdn.example.com/photo.png", variables: {} },
            { fields: { src: "{cloudSrc}" } },
        );
        expect(result).toBe("![](https://cdn.example.com/photo.png)");
    });
});

describe("matches-to-sources data URI edge cases", () => {
    it("should handle data URI with gif format", async () => {
        const { matchesToSources } = await import("../src/upload/matches-to-sources.js");
        const gifBase64 = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
        const matches: ImageMatch[] = [
            {
                type: "local",
                src: `data:image/gif;base64,${gifBase64}`,
                alt: "GIF",
                raw: `![GIF](data:image/gif;base64,${gifBase64})`,
                syntax: "md",
                refType: "image",
            },
        ];
        const sources = matchesToSources(matches, "/tmp");
        expect(sources).toHaveLength(1);
        expect(sources[0].kind).toBe("buffer");
        if (sources[0].kind === "buffer") {
            expect(sources[0].ext).toBe(".gif");
        }
    });

    it("should silently skip malformed data URIs", async () => {
        const { matchesToSources } = await import("../src/upload/matches-to-sources.js");
        const matches: ImageMatch[] = [
            {
                type: "local",
                src: "data:image/png;base64,!!!invalid-base64!!!",
                alt: "Bad",
                raw: "![Bad](data:image/png;base64,!!!invalid-base64!!!)",
                syntax: "md",
                refType: "image",
            },
        ];
        const sources = matchesToSources(matches, "/tmp");
        expect(sources).toHaveLength(1);
        expect(sources[0].kind).toBe("buffer");
    });

    it("should handle absolute local path resolution", async () => {
        const { matchesToSources } = await import("../src/upload/matches-to-sources.js");
        const matches: ImageMatch[] = [
            {
                type: "local",
                src: "/absolute/path/to/image.png",
                alt: "Absolute",
                raw: "![Absolute](/absolute/path/to/image.png)",
                syntax: "md",
                refType: "image",
            },
        ];
        const sources = matchesToSources(matches, "/tmp");
        expect(sources).toHaveLength(1);
        expect(sources[0].kind).toBe("file");
        if (sources[0].kind === "file") {
            expect(sources[0].absPath).toBe(resolve("/tmp", "/absolute/path/to/image.png"));
        }
    });
});
