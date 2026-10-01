/**
 * pages.js — Guide pages, chapters, and navigation helpers.
 *
 * Globs markdown documentation from ./content/<chapter>/ and organizes it
 * into chapters. A page's slug is its `permalink` frontmatter (e.g.
 * "start/welcome"); its chapter is the first segment of that slug and its
 * position within the chapter is the `order` frontmatter.
 */

import { Press } from "@stnd/press";

const guideGlob = import.meta.glob("./content/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

// A chapter is a content folder; a page belongs to the chapter named by the
// first segment of its permalink. Pages inside a chapter are ordered by the
// `order:` frontmatter key (not by file name or permalink).
export const CHAPTERS = [
  {
    slug: "start",
    title: "Start here",
    desc: "What Standard Garden is, your first note, and your account.",
  },
  {
    slug: "publish",
    title: "Write & Publish",
    desc: "The web writer and the Obsidian plugin: publishing, syncing, status.",
  },
  {
    slug: "style",
    title: "Make it yours",
    desc: "Frontmatter, themes, layouts, CSS hooks, and your garden's front page.",
  },
  {
    slug: "explore",
    title: "Explore & Connect",
    desc: "Reading the garden, the Mycelium, and the natural cycle of notes.",
  },
  {
    slug: "reference",
    title: "Reference",
    desc: "Command palette, shortcuts, deep links, API, CLI, and the lexicon.",
  },
  {
    slug: "why",
    title: "Why Standard Garden",
    desc: "The philosophy: the three respects, the slow web, and the temperaments.",
  },
];

export function getGuidePages() {
  return Press.fromGlob(guideGlob);
}

export function chapterOf(slug) {
  if (!slug) return undefined;
  const prefix = slug.split("/")[0];
  return CHAPTERS.find((c) => c.slug === prefix);
}

const orderOf = (page) => Number(page.frontmatter?.order ?? Infinity);

export function pagesByChapter(chapterSlug, allPages) {
  return allPages
    .filter((p) => p.slug.split("/")[0] === chapterSlug)
    .sort(
      (a, b) =>
        orderOf(a) - orderOf(b) ||
        a.title.localeCompare(b.title, "en", { numeric: true }),
    );
}

export function firstPageOfChapter(chapterSlug, allPages) {
  return pagesByChapter(chapterSlug, allPages)[0];
}
