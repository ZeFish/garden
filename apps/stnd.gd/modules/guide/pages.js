/**
 * pages.js — Guide pages, chapters, and navigation helpers.
 *
 * Globs markdown documentation from ./content/ and organizes it into chapters.
 */

import { Press } from "@stnd/press";

const guideGlob = import.meta.glob(
  [
    "./content/1-philosophy/**/*.md",
    "./content/2-getting-started/**/*.md",
    "./content/3-protocols/**/*.md",
  ],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

export const CHAPTERS = [
  {
    slug: "getting-started",
    title: "Chapter I: Getting Started",
    desc: "Everything you need to plant, write, and customize your garden.",
    match: ["getting-started", "1-getting-started", "2-getting-started"],
  },
  {
    slug: "philosophy",
    title: "Chapter II: Philosophy",
    desc: "The foundational principles — the three respects, temperaments, and edge sustainability.",
    match: ["philosophy", "1-philosophy", "2-philosophy"],
  },
  {
    slug: "protocols",
    title: "Chapter III: Protocols",
    desc: "Commands, APIs, CLI, compost pipeline, mycelium, and deep linking.",
    match: ["protocols", "3-protocols"],
  },
];

/**
 * Normalize slug to canonical clean form: e.g. "1-getting-started/welcome" -> "getting-started/welcome"
 */
export function normalizeGuideSlug(slug) {
  if (!slug) return slug;
  return slug
    .replace(/^1-getting-started\//, "getting-started/")
    .replace(/^2-getting-started\//, "getting-started/")
    .replace(/^1-philosophy\//, "philosophy/")
    .replace(/^2-philosophy\//, "philosophy/")
    .replace(/^3-protocols\//, "protocols/");
}

/**
 * Remove decimal prefix numbers from titles (e.g. "1.4 The Local Atelier" -> "The Local Atelier")
 */
export function cleanTitle(title) {
  if (!title) return "";
  return title.replace(/^\d+(\.\d+)*\s*[-–—:]*\s*/, "").trim();
}

export function getGuidePages() {
  const pages = Press.fromGlob(guideGlob);
  return pages.map((page) => {
    const rawSlug = page.slug;
    const canonical = normalizeGuideSlug(rawSlug);
    page.canonicalSlug = canonical;
    page.legacySlug = rawSlug;
    page.displayTitle = cleanTitle(page.title);
    return page;
  });
}

export function chapterOf(slug) {
  if (!slug) return undefined;
  const canonical = normalizeGuideSlug(slug);
  const prefix = canonical.split("/")[0];
  return CHAPTERS.find((c) => c.slug === prefix || c.match.includes(prefix));
}

export function pagesByChapter(chapterSlug, allPages) {
  const chapter = CHAPTERS.find((c) => c.slug === chapterSlug);
  if (!chapter) return [];

  return allPages
    .filter((p) => {
      const canonical = p.canonicalSlug || normalizeGuideSlug(p.slug);
      const prefix = canonical.split("/")[0];
      return prefix === chapter.slug || chapter.match.includes(prefix);
    })
    .sort((a, b) =>
      (a.legacySlug || a.slug).localeCompare(b.legacySlug || b.slug, "en", {
        numeric: true,
      }),
    );
}

export function firstPageOfChapter(chapterSlug, allPages) {
  return pagesByChapter(chapterSlug, allPages)[0];
}
