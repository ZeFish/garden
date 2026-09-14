import { describe, it, expect } from "vitest";
import { resolveGuideSlug } from "../server/slug-resolver";
import { normalizeGuideSlug, chapterOf, CHAPTERS } from "../pages";

describe("Guide Slug Resolver", () => {
  it("resolves clean canonical slugs directly", () => {
    expect(resolveGuideSlug("getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("protocols/api-reference")).toBe("protocols/api-reference");
  });

  it("handles legacy /docs/ and leading/trailing slashes", () => {
    expect(resolveGuideSlug("/docs/getting-started/welcome/")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("/guide/philosophy/three-pillars/")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("docs/api-reference/api")).toBe("protocols/api-reference");
    expect(resolveGuideSlug("docs/api-reference/cli")).toBe("protocols/cli-reference");
    expect(resolveGuideSlug("docs/general/deep-linking")).toBe("protocols/deep-linking");
  });

  it("normalizes numeric chapter folder prefixes", () => {
    expect(resolveGuideSlug("1-getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("2-getting-started/welcome")).toBe("getting-started/welcome");
    expect(resolveGuideSlug("1-philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("2-philosophy/three-pillars")).toBe("philosophy/three-pillars");
    expect(resolveGuideSlug("3-protocols/api-reference")).toBe("protocols/api-reference");
  });

  it("cleans obsidian climb paths and .md extensions", () => {
    expect(resolveGuideSlug("../../../../Idéee Articles/docs/getting-started/welcome.md")).toBe(
      "getting-started/welcome",
    );
  });

  it("maps legacy alias for respect-for-user to respect-for-reader", () => {
    expect(resolveGuideSlug("philosophy/respect-for-user")).toBe("philosophy/respect-for-reader");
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
