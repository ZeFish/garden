import { describe, it, expect } from "vitest";
import { resolveGuideSlug } from "../server/slug-resolver";
import { normalizeGuideSlug, chapterOf, CHAPTERS } from "../pages";

describe("Guide Slug Resolver", () => {
  it("resolves clean canonical slugs directly", () => {
    expect(resolveGuideSlug("getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("protocols/api-reference")).toBe("protocols/api-reference");
    expect(resolveGuideSlug("getting-started/editorial-visuals")).toBe("getting-started/editorial-visuals");
    expect(resolveGuideSlug("philosophy/manifesto")).toBe("philosophy/manifesto");
    expect(resolveGuideSlug("protocols/lexicon")).toBe("protocols/lexicon");
  });

  it("normalizes numeric chapter folder prefixes and strip extensions", () => {
    expect(resolveGuideSlug("1-getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("2-getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("1-philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("2-philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("3-protocols/api-reference")).toBe("protocols/api-reference");
    expect(resolveGuideSlug("getting-started/welcome.md")).toBe("getting-started/welcome");
  });
});

describe("Guide Navigation & Chapter Helpers", () => {
  it("normalizes guide slugs correctly", () => {
    expect(normalizeGuideSlug("2-getting-started/writer")).toBe("getting-started/writer");
    expect(normalizeGuideSlug("1-philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(normalizeGuideSlug("3-protocols/compost")).toBe("protocols/compost");
  });

  it("finds corresponding chapter by slug", () => {
    const chap1 = chapterOf("getting-started/welcome");
    expect(chap1?.slug).toBe("getting-started");
    expect(chap1?.title).toBe("Chapter I: Getting Started");

    const chap2 = chapterOf("philosophy/three-pillars");
    expect(chap2?.slug).toBe("philosophy");
    expect(chap2?.title).toBe("Chapter II: Philosophy");

    const chap3 = chapterOf("protocols/api-reference");
    expect(chap3?.slug).toBe("protocols");
    expect(chap3?.title).toBe("Chapter III: Protocols");
  });
});
