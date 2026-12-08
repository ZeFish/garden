import { describe, it, expect } from "vitest";
import { CHAPTERS, chapterOf, getGuidePages, pagesByChapter } from "../pages";

describe("Guide chapters", () => {
  it("finds the chapter from the first slug segment", () => {
    expect(chapterOf("start/welcome")?.slug).toBe("start");
    expect(chapterOf("reference/api")?.title).toBe("Reference");
    expect(chapterOf("unknown/page")).toBeUndefined();
  });
});

describe("Guide pages", () => {
  const pages = getGuidePages();

  it("slugs every page by its permalink, under a known chapter", () => {
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(chapterOf(page.slug), page.slug).toBeDefined();
    }
  });

  it("has no empty chapter", () => {
    for (const chapter of CHAPTERS) {
      expect(pagesByChapter(chapter.slug, pages).length, chapter.slug).toBeGreaterThan(0);
    }
  });

  it("orders a chapter by frontmatter `order`", () => {
    const slugs = pagesByChapter("start", pages).map((p) => p.slug);
    expect(slugs).toEqual(["start/welcome", "start/first-note", "start/account"]);
  });

  it("separates Essential and Power User guide pages via single-source frontmatter", () => {
    const powerSlugs = pages
      .filter((p) => p.frontmatter?.audience === "power")
      .map((p) => p.slug);
    expect(powerSlugs).toContain("reference/api");
    expect(powerSlugs).toContain("style/css-hooks");
    expect(powerSlugs).not.toContain("start/welcome");
    expect(powerSlugs).not.toContain("start/first-note");
  });
});
