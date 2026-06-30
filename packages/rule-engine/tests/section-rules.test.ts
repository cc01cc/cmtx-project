import { describe, expect, it } from "vitest";
import {
    addSectionNumbersRule,
    removeSectionNumbersRule,
} from "../src/rules/built-in/section-rules.js";
import type { RuleContext } from "../src/rules/rule-types.js";

const createContext = (document: string): RuleContext => ({
    document,
    filePath: "/test.md",
});

describe("addSectionNumbersRule", () => {
    it("should add section numbers to headings", () => {
        const md = "# Title\n\n## Section\n\n### Subsection";
        const result = addSectionNumbersRule.execute(createContext(md));
        expect(result.modified).toBe(true);
        expect(result.content).toContain("1. Section");
        expect(result.content).toContain("1.1. Subsection");
    });

    it("should not modify document without headings", () => {
        const md = "Plain text";
        const result = addSectionNumbersRule.execute(createContext(md));
        expect(result.modified).toBe(false);
        expect(result.content).toBe(md);
    });

    it("should respect startLevel config", () => {
        const md = "# Title\n\n## Section A\n\n## Section B";
        const result = addSectionNumbersRule.execute(createContext(md), { startLevel: 2 });
        expect(result.content).not.toContain("1. Title");
        expect(result.content).toContain("1. Section A");
        expect(result.content).toContain("2. Section B");
    });

    it("should respect minLevel config", () => {
        const md = "# Title\n\n## Section\n\n### Subsection";
        const result = addSectionNumbersRule.execute(createContext(md), {
            minLevel: 2,
            maxLevel: 2,
        });
        expect(result.content).toContain("1. Section");
        expect(result.content).not.toContain("1.1. Subsection");
    });

    it("should use custom separator", () => {
        const md = "# Title\n\n## Section\n\n### Subsection";
        const result = addSectionNumbersRule.execute(createContext(md), {
            separator: "-",
        });
        expect(result.content).toContain("1-1- Subsection");
    });

    it("should number h1 headings starting from startLevel", () => {
        const md = "# Title\n\n## Section";
        const result = addSectionNumbersRule.execute(createContext(md));
        expect(result.content).toContain("1. Title");
        expect(result.content).toContain("1.1. Section");
    });
});

describe("removeSectionNumbersRule", () => {
    it("should remove section numbers from headings", () => {
        const md = "# Title\n\n## 1. Section\n\n### 1.1. Subsection";
        const result = removeSectionNumbersRule.execute(createContext(md));
        expect(result.modified).toBe(true);
        expect(result.content).toContain("## Section");
        expect(result.content).toContain("### Subsection");
    });

    it("should not modify document without section numbers", () => {
        const md = "# Title\n\n## Section";
        const result = removeSectionNumbersRule.execute(createContext(md));
        expect(result.modified).toBe(false);
        expect(result.content).toBe(md);
    });

    it("should handle mixed numbered and unnumbered headings", () => {
        const md = "# Title\n\n## 1. Section A\n\n## Section B";
        const result = removeSectionNumbersRule.execute(createContext(md));
        expect(result.content).toContain("## Section A");
        expect(result.content).toContain("## Section B");
    });

    it("should respect minLevel and maxLevel config", () => {
        const md = "## 1. Section\n\n### 1.1. Subsection";
        const result = removeSectionNumbersRule.execute(createContext(md), {
            minLevel: 3,
            maxLevel: 3,
        });
        expect(result.content).toContain("## 1. Section");
        expect(result.content).toContain("### Subsection");
    });
});
