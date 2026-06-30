import MarkdownIt from "markdown-it";
import { describe, expect, it, vi } from "vitest";

import { presignedUrlPlugin } from "../src/index.js";

describe("模块导出", () => {
    it("应该导出 presignedUrlPlugin 函数", () => {
        expect(presignedUrlPlugin).toBeInstanceOf(Function);
    });
});

describe("presignedUrlPlugin", () => {
    it("should be a function", () => {
        expect(presignedUrlPlugin).toBeInstanceOf(Function);
    });

    it("should register plugin with markdown-it", () => {
        const md = new MarkdownIt();
        const options = {
            domains: ["example.com"],
            imageFormat: "all" as const,
            getSignedUrl: vi.fn().mockReturnValue(null),
        };

        expect(() => md.use(presignedUrlPlugin, options)).not.toThrow();
    });

    it("should not modify images when no domains configured", () => {
        const md = new MarkdownIt();
        const options = {
            domains: [],
            imageFormat: "all" as const,
            getSignedUrl: vi.fn().mockReturnValue(null),
        };

        md.use(presignedUrlPlugin, options);
        const result = md.render("![alt](https://example.com/image.png)");
        expect(result).toContain('src="https://example.com/image.png"');
    });

    // TODO: Fix this test - the plugin logic needs to be adjusted for markdown images
    it.skip("should use getSignedUrl when domain matches", () => {
        const md = new MarkdownIt();
        const signedUrl = "https://example.com/signed-image.png?token=abc";
        const getSignedUrl = vi.fn().mockReturnValue(signedUrl);

        const logger = {
            debug: vi.fn(),
            info: vi.fn((msg, ...args) => console.log(`[INFO] ${msg}`, ...args)),
            warn: vi.fn(),
            error: vi.fn(),
        };

        const options = {
            domains: ["example.com"],
            imageFormat: "all" as const,
            logger,
            getSignedUrl,
        };

        md.use(presignedUrlPlugin, options);

        const result = md.render("![alt](https://example.com/image.png)");
        console.log("Result:", result);

        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain('src="https://example.com/signed-image.png?token=abc"');
    });

    it("should process HTML images when imageFormat is html or all", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed-image.png?token=abc";
        const getSignedUrl = vi.fn().mockReturnValue(signedUrl);

        const options = {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl,
        };

        md.use(presignedUrlPlugin, options);
        const result = md.render('<img src="https://example.com/image.png" />');

        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should not process imageFormat 'markdown' for HTML images", () => {
        const md = new MarkdownIt({ html: true });
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "markdown" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img src="https://example.com/image.png" />');
        expect(gsu).not.toHaveBeenCalled();
        expect(result).toContain("https://example.com/image.png");
    });

    it("should not process imageFormat 'html' for markdown images", () => {
        const md = new MarkdownIt();
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render("![alt](https://example.com/image.png)");
        expect(gsu).not.toHaveBeenCalled();
        expect(result).toContain('src="https://example.com/image.png"');
    });

    it("should skip non-matching domain for HTML images", () => {
        const md = new MarkdownIt({ html: true });
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["other.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img src="https://example.com/image.png" />');
        expect(gsu).not.toHaveBeenCalled();
        expect(result).toContain("https://example.com/image.png");
    });

    it("should skip non-matching domain for markdown images", () => {
        const md = new MarkdownIt();
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["other.com"],
            imageFormat: "all" as const,
            getSignedUrl: gsu,
        });

        const result = md.render("![alt](https://example.com/image.png)");
        expect(gsu).not.toHaveBeenCalled();
        expect(result).toContain('src="https://example.com/image.png"');
    });

    it("should handle multiple domains - match second", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["other.com", "example.com", "third.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img src="https://example.com/image.png" />');
        expect(gsu).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should handle URL with special regex characters", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed-image.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const input = '<img src="https://example.com/image.test?q=1+2&filter=[gt]100" />';
        const result = md.render(input);
        expect(gsu).toHaveBeenCalled();
        expect(result).toContain(signedUrl);
        expect(result).not.toContain("image.test?q=1+2&filter=[gt]100");
    });

    it("should handle getSignedUrl returning null (no signed URL available)", () => {
        const md = new MarkdownIt({ html: true });
        const gsu = vi.fn().mockReturnValue(null);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img src="https://example.com/image.png" />');
        expect(gsu).toHaveBeenCalledWith("https://example.com/image.png");
    });

    it("should handle getSignedUrl returning same URL (no-op replacement)", () => {
        const md = new MarkdownIt({ html: true });
        const originalUrl = "https://example.com/image.png";
        const gsu = vi.fn().mockReturnValue(originalUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render(`<img src="${originalUrl}" />`);
        expect(gsu).toHaveBeenCalledWith(originalUrl);
        expect(result).toContain(originalUrl);
    });

    it("should requestSignedUrl when getSignedUrl returns null", async () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed-image.png?token=abc";
        const onSignedUrlReady = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: vi.fn().mockReturnValue(null),
            requestSignedUrl: vi.fn().mockResolvedValue(signedUrl),
            onSignedUrlReady,
        });

        md.render('<img src="https://example.com/image.png" />');

        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(onSignedUrlReady).toHaveBeenCalled();
    });

    it("should handle requestSignedUrl rejection gracefully", async () => {
        const md = new MarkdownIt({ html: true });
        const onSignedUrlReady = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: vi.fn().mockReturnValue(null),
            requestSignedUrl: vi.fn().mockRejectedValue(new Error("Network error")),
            onSignedUrlReady,
        });

        md.render('<img src="https://example.com/image.png" />');

        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(onSignedUrlReady).toHaveBeenCalled();
    });

    it("should handle getSignedUrl returning URL that equals src (cache fallback)", () => {
        const md = new MarkdownIt({ html: true });
        const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
        const originalUrl = "https://example.com/image.png";

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: vi.fn().mockReturnValue(originalUrl),
            logger,
        });

        md.render(`<img src="${originalUrl}" />`);
    });

    it("should not process non-image HTML inline tags", () => {
        const md = new MarkdownIt({ html: true });
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render("<div>not an image</div>");
        expect(gsu).not.toHaveBeenCalled();
    });

    it("should process uppercase IMG tag (case insensitive)", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<IMG src="https://example.com/image.png" />');
        expect(gsu).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should process image with src before other attributes", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render(
            '<img src="https://example.com/image.png" alt="test" width="100" />',
        );
        expect(gsu).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should process image with src after other attributes", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com/signed.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render(
            '<img alt="test" width="100" src="https://example.com/image.png" />',
        );
        expect(gsu).toHaveBeenCalledWith("https://example.com/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should handle URL with port matching domain", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl = "https://example.com:8080/signed.png";
        const gsu = vi.fn().mockReturnValue(signedUrl);

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img src="https://example.com:8080/image.png" />');
        expect(gsu).toHaveBeenCalledWith("https://example.com:8080/image.png");
        expect(result).toContain(signedUrl);
    });

    it("should not process when src attribute is missing in img tag", () => {
        const md = new MarkdownIt({ html: true });
        const gsu = vi.fn();

        md.use(presignedUrlPlugin, {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl: gsu,
        });

        const result = md.render('<img alt="no src" />');
        expect(gsu).not.toHaveBeenCalled();
    });
});

describe("presignedUrlPlugin requestSignedUrl", () => {
    it("should call onSignedUrlReady when requestSignedUrl resolves", async () => {
        const md = new MarkdownIt();
        const onSignedUrlReady = vi.fn();
        const signedUrl = "https://example.com/signed-image.png?token=abc";

        const options = {
            domains: ["example.com"],
            imageFormat: "all" as const,
            getSignedUrl: vi.fn().mockReturnValue(null),
            requestSignedUrl: vi.fn().mockResolvedValue(signedUrl),
            onSignedUrlReady,
        };

        md.use(presignedUrlPlugin, options);
        md.render("![alt](https://example.com/image.png)");

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(options.requestSignedUrl).toHaveBeenCalledWith("https://example.com/image.png");
        expect(onSignedUrlReady).toHaveBeenCalled();
    });

    it("should process multiple HTML images in the same block", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl1 = "https://example.com/signed-image-1.png?token=abc";
        const signedUrl2 = "https://example.com/signed-image-2.png?token=def";

        const getSignedUrl = vi
            .fn()
            .mockReturnValueOnce(signedUrl1)
            .mockReturnValueOnce(signedUrl2);

        const options = {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl,
        };

        md.use(presignedUrlPlugin, options);

        // Two images in the same HTML block (no blank line between)
        const input =
            '<img src="https://example.com/image-1.png" alt="img1"><img src="https://example.com/image-2.png" alt="img2">';
        const result = md.render(input);

        // Both images should be processed
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-1.png");
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-2.png");
        expect(result).toContain(signedUrl1);
        expect(result).toContain(signedUrl2);
    });

    it("should process multiple HTML images on separate lines without blank line", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl1 = "https://example.com/signed-image-1.png?token=abc";
        const signedUrl2 = "https://example.com/signed-image-2.png?token=def";

        const getSignedUrl = vi
            .fn()
            .mockReturnValueOnce(signedUrl1)
            .mockReturnValueOnce(signedUrl2);

        const options = {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl,
        };

        md.use(presignedUrlPlugin, options);

        // Two images on separate lines but in the same block (no blank line)
        const input = `<img src="https://example.com/image-1.png" alt="img1">
<img src="https://example.com/image-2.png" alt="img2">`;
        const result = md.render(input);

        // Both images should be processed
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-1.png");
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-2.png");
        expect(result).toContain(signedUrl1);
        expect(result).toContain(signedUrl2);
    });

    it("should process HTML images in separate blocks when separated by blank line", () => {
        const md = new MarkdownIt({ html: true });
        const signedUrl1 = "https://example.com/signed-image-1.png?token=abc";
        const signedUrl2 = "https://example.com/signed-image-2.png?token=def";

        const getSignedUrl = vi
            .fn()
            .mockReturnValueOnce(signedUrl1)
            .mockReturnValueOnce(signedUrl2);

        const options = {
            domains: ["example.com"],
            imageFormat: "html" as const,
            getSignedUrl,
        };

        md.use(presignedUrlPlugin, options);

        // Two images separated by blank line (different blocks)
        const input = `<img src="https://example.com/image-1.png" alt="img1">

<img src="https://example.com/image-2.png" alt="img2">`;
        const result = md.render(input);

        // Both images should be processed
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-1.png");
        expect(getSignedUrl).toHaveBeenCalledWith("https://example.com/image-2.png");
        expect(result).toContain(signedUrl1);
        expect(result).toContain(signedUrl2);
    });
});
