import { describe, it, expect } from "vitest";
import {
    parseFileRefs,
    parseImages,
    filterFileRefs,
    filterImages,
    replaceFileRefs,
    updateImageRefs,
} from "../src/index.js";
import type { FileRef, ImageMatch } from "../src/index.js";

describe("parseFileRefs", () => {
    it("返回空文本的空数组", () => {
        expect(parseFileRefs("")).toEqual([]);
    });

    it("返回无引用文本的空数组", () => {
        expect(parseFileRefs("hello world")).toEqual([]);
    });

    it("解析 Markdown 链接 [text](url) → refType: link", () => {
        const result = parseFileRefs("[doc](report.pdf)");
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("link");
        expect(result[0].src).toBe("report.pdf");
        expect(result[0].text).toBe("doc");
        expect(result[0].syntax).toBe("md");
        expect(result[0].type).toBe("local");
    });

    it("解析 Markdown 图片 ![alt](url) → refType: image", () => {
        const result = parseFileRefs("![img](photo.png)");
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("image");
        expect(result[0].src).toBe("photo.png");
        expect(result[0].text).toBe("img");
        expect(result[0].syntax).toBe("md");
    });

    it("解析 HTML <a href> → refType: link", () => {
        const result = parseFileRefs('<a href="https://example.com/doc.pdf">Download</a>');
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("link");
        expect(result[0].src).toBe("https://example.com/doc.pdf");
        expect(result[0].type).toBe("web");
        expect(result[0].syntax).toBe("html");
    });

    it("解析 HTML <video src> → refType: media", () => {
        const result = parseFileRefs('<video src="movie.mp4"></video>');
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("media");
        expect(result[0].src).toBe("movie.mp4");
    });

    it("解析 HTML <audio src> → refType: media", () => {
        const result = parseFileRefs('<audio src="sound.mp3"></audio>');
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("media");
        expect(result[0].src).toBe("sound.mp3");
    });

    it("解析 bare URL → refType: other", () => {
        const result = parseFileRefs("visit https://example.com/file.pdf for details");
        const bareUrls = result.filter((r) => r.refType === "other");
        expect(bareUrls).toHaveLength(1);
        expect(bareUrls[0].src).toBe("https://example.com/file.pdf");
    });

    it("混合引用：同时含 ![]() 和 []()", () => {
        const text = "![img](a.png) and [doc](b.pdf) and <img src='c.jpg'>";
        const result = parseFileRefs(text);
        expect(result).toHaveLength(3);
        const images = result.filter((r) => r.refType === "image");
        const links = result.filter((r) => r.refType === "link");
        expect(images).toHaveLength(2);
        expect(links).toHaveLength(1);
        expect(links[0].src).toBe("b.pdf");
    });

    it("options.refTypes 过滤: 只取 link", () => {
        const text = "![img](a.png) [doc](b.pdf)";
        const result = parseFileRefs(text, { refTypes: ["link"] });
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("link");
    });

    it("格式错误的 Markdown 链接（缺括号）不应匹配", () => {
        const result = parseFileRefs("[doc](report.pdf");
        expect(result.filter((r) => r.refType === "link")).toHaveLength(0);
    });

    it("空的 alt 文本依然返回 FileRef", () => {
        const result = parseFileRefs("[](url.pdf)");
        expect(result).toHaveLength(1);
        expect(result[0].src).toBe("url.pdf");
        expect(result[0].text).toBe("");
    });

    it("Markdown 图片带 title", () => {
        const result = parseFileRefs('![img](photo.png "Photo Title")');
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("image");
        expect(result[0].src).toBe("photo.png");
        expect(result[0].title).toBe("Photo Title");
    });

    it("parseImages 委托 parseFileRefs 返回一致的结果", () => {
        const text = "![a](x.png) ![b](y.jpg)";
        const parsedImages = parseImages(text);
        const fileRefs = parseFileRefs(text, { refTypes: ["image"] });
        expect(parsedImages).toHaveLength(fileRefs.length);
        parsedImages.forEach((img, i) => {
            expect(img.src).toBe(fileRefs[i].src);
            expect(img.raw).toBe(fileRefs[i].raw);
        });
    });
});

describe("filterFileRefs", () => {
    it("无选项返回全部引用", () => {
        const text = "![img](a.png) [doc](b.pdf)";
        const result = filterFileRefs(text);
        expect(result).toHaveLength(2);
    });

    it("按 refType: image 过滤", () => {
        const text = "![img](a.png) [doc](b.pdf)";
        const result = filterFileRefs(text, { mode: "refType", value: "image" });
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("image");
    });

    it("按 refType: link 过滤", () => {
        const text = "![img](a.png) [doc](b.pdf)";
        const result = filterFileRefs(text, { mode: "refType", value: "link" });
        expect(result).toHaveLength(1);
        expect(result[0].refType).toBe("link");
    });

    it("按 refType 数组过滤", () => {
        const text = "![img](a.png) [doc](b.pdf) <video src='m.mp4'>";
        const result = filterFileRefs(text, { mode: "refType", value: ["image", "media"] });
        expect(result).toHaveLength(2);
        expect(result[0].refType).toBe("image");
        expect(result[1].refType).toBe("media");
    });

    it("按 sourceType: web 过滤", () => {
        const text = "![img](local.png) [doc](https://example.com/doc.pdf)";
        const result = filterFileRefs(text, { mode: "sourceType", value: "web" });
        expect(result).toHaveLength(1);
        expect(result[0].type).toBe("web");
    });

    it("refType 无匹配时返回空数组", () => {
        const text = "![img](a.png)";
        const result = filterFileRefs(text, { mode: "refType", value: "link" });
        expect(result).toHaveLength(0);
    });

    it("空文本返回空数组", () => {
        expect(filterFileRefs("")).toEqual([]);
    });

    it("filterImages 与 filterFileRefs refType:image 结果一致", () => {
        const text = "![a](x.png) [b](y.pdf) ![c](z.jpg)";
        const images = filterImages(text);
        const refs = filterFileRefs(text, { mode: "refType", value: "image" });
        expect(images).toHaveLength(refs.length);
        images.forEach((img, i) => {
            expect(img.src).toBe(refs[i].src);
        });
    });
});

describe("replaceFileRefs", () => {
    it("替换 Markdown 链接的 src", () => {
        const text = "See [doc](old.pdf) for details";
        const result = replaceFileRefs(text, [
            { field: "src", pattern: "old.pdf", targetRefType: "link", newSrc: "new.pdf" },
        ]);
        expect(result.newText).toContain("[doc](new.pdf)");
        expect(result.replacements).toHaveLength(1);
    });

    it("替换 Markdown 图片的 src", () => {
        const text = "![img](old.png)";
        const result = replaceFileRefs(text, [
            { field: "src", pattern: "old.png", targetRefType: "image", newSrc: "new.png" },
        ]);
        expect(result.newText).toContain("![img](new.png)");
    });

    it("替换 link 为 image 语法", () => {
        const text = "[doc](old.pdf)";
        const result = replaceFileRefs(text, [
            {
                field: "src",
                pattern: "old.pdf",
                targetRefType: "image",
                newSrc: "new.png",
                newText: "img",
            },
        ]);
        expect(result.newText).toContain("![img](new.png)");
    });

    it("updateImageRefs 保持向后兼容", () => {
        const text = "![img](old.png)";
        const result = updateImageRefs(text, [
            { field: "src", pattern: "old.png", newSrc: "new.png", newAlt: "new img" },
        ]);
        expect(result.newText).toContain("![new img](new.png)");
    });
});

describe("FileRef type compatibility (backward compat)", () => {
    it("ImageMatch 可赋值给 FileRef", () => {
        const img: ImageMatch = {
            type: "web",
            alt: "test",
            src: "https://example.com/img.png",
            raw: "![test](https://example.com/img.png)",
            syntax: "md",
            refType: "image",
        };
        const ref: FileRef = img;
        expect(ref.refType).toBe("image");
        expect(ref.src).toBe(img.src);
    });

    it("parseImages 与 parseFileRefs refType:image 全字段一致", () => {
        const text = "![alt](img.png) <img src='photo.jpg' alt='photo'>";
        const images = parseImages(text);
        const refs = parseFileRefs(text, { refTypes: ["image"] });

        expect(images.length).toBe(refs.length);

        for (let i = 0; i < images.length; i++) {
            expect(images[i].src).toBe(refs[i].src);
            expect(images[i].raw).toBe(refs[i].raw);
            expect(images[i].syntax).toBe(refs[i].syntax);
        }
    });
});
