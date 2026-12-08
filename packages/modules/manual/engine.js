/**
 * Manual engine — turns a flat list of pages into chapters, a reading order,
 * static Astro paths, and a sidebar. Knows nothing about WHERE pages come from
 * or WHAT the chapters are: the app hands both in.
 */

import { Press } from "@stnd/press";

/**
 * Resolve a page's publication state per the Standard frontmatter contract
 * (Standard::Vault §1.2, /manual/vault/frontmatter):
 *   - When `requirePublish` is `true` (default), `publish` must be exactly `true`.
 *   - When `requirePublish` is `false` (for dedicated manual folders), pages
 *     compile unless `publish: false` opts them out.
 *   - `visibility` then gates discoverability: `public` (default) lists it;
 *     `unlisted` builds it but hides it from listings; `private` ignores it.
 *
 * Returns `{ routed, listed }`: routed controls route generation;
 * listed controls index/shelf visibility.
 */
export function publishState(frontmatter, { requirePublish = true } = {}) {
  if (requirePublish) {
    if (frontmatter?.publish !== true) return { routed: false, listed: false };
  } else if (frontmatter?.publish === false) {
    return { routed: false, listed: false };
  }
  const v = frontmatter?.visibility;
  if (v === "private") return { routed: false, listed: false };
  if (v === "unlisted") return { routed: true, listed: false };
  return { routed: true, listed: true };
}

/** Stamp each page with its publication flags (routed / listed). */
export function stampPublish(pages, options) {
  for (const p of pages) {
    const { routed, listed } = publishState(p.frontmatter, options);
    p.routed = routed;
    p.listed = listed;
  }
  return pages;
}

/**
 * Turn an eager `import.meta.glob(..., { query: "?raw", import: "default", eager: true })`
 * map into stamped Press pages.
 *
 * @param {Record<string, unknown>} globResult
 * @param {{ prefix?: string, requirePublish?: boolean }} [options]
 */
export function pagesFromGlob(globResult, { prefix = "", requirePublish = true } = {}) {
  let pages = Press.fromGlob(globResult);
  const cleanPrefix = String(prefix || "").replace(/^\/+|\/+$/g, "");
  if (cleanPrefix) {
    const head = `${cleanPrefix}/`;
    pages = pages.map((p) => {
      const slug = p.slug;
      if (slug === cleanPrefix) {
        return new Press(p.content, { ...p.options, slug: "" });
      }
      if (slug && slug.startsWith(head)) {
        return new Press(p.content, { ...p.options, slug: slug.slice(head.length) });
      }
      return p;
    });
  }
  return stampPublish(pages, { requirePublish });
}

const isListed = (p) => p.listed !== false;
const isRouted = (p) => p.routed !== false;
const orderOf = (p) => {
  const n = Number(p.frontmatter?.order);
  return Number.isFinite(n) ? n : Infinity;
};

/**
 * @param {object} config
 * @param {Array<{slug: string, title: string, desc?: string, aggregate?: string[]}>} config.chapters
 *   The shelf, in order. An `aggregate` chapter collects whole slug segments.
 * @param {Array<{id: string, num?: string, title: string, desc?: string, chapters: string[]}>} [config.pillars]
 *   Optional grouping of chapters (the sidebar's section headings).
 * @param {(chapterSlug: string, pageSlug: string) => string | null} [config.sidebarGroup]
 *   Optional sub-heading for a page inside a chapter; a heading is emitted when it changes.
 */
export function createManual({ chapters, pillars = [], sidebarGroup = () => null }) {
  const CHAPTERS = chapters;
  const PILLARS = pillars;

  /**
   * Which chapter does a page slug belong to?
   * Returns `undefined` for the index page or any slug that matches no chapter
   * (callers fall back to the library view).
   */
  function chapterOf(slug) {
    if (!slug) return undefined;
    const exact = CHAPTERS.find((c) => c.slug === slug);
    if (exact) return exact;
    const nested = CHAPTERS.find(
      (c) => !c.aggregate && (slug === c.slug || slug.startsWith(`${c.slug}/`)),
    );
    if (nested) return nested;
    return CHAPTERS.find((c) =>
      c.aggregate?.some((seg) => slug === seg || slug.startsWith(`${seg}/`)),
    );
  }

  /** Which pillar does a page slug or chapter slug belong to? */
  function pillarOf(slug) {
    const chapter = chapterOf(slug) || CHAPTERS.find((c) => c.slug === slug);
    if (!chapter) return undefined;
    return PILLARS.find((p) => p.chapters.includes(chapter.slug));
  }

  /** Ordered pages belonging to a chapter. */
  function pagesByChapter(chapterSlug, allPages) {
    const chapter = CHAPTERS.find((c) => c.slug === chapterSlug);
    if (!chapter) return [];

    const segmentOf = (slug) => {
      if (!slug) return undefined;
      if (chapter.aggregate) {
        return chapter.aggregate.find((seg) => slug === seg || slug.startsWith(`${seg}/`));
      }
      return slug === chapter.slug || slug.startsWith(`${chapter.slug}/`) ? chapter.slug : undefined;
    };

    return allPages
      .filter((p) => segmentOf(p.slug) !== undefined)
      .sort((a, b) => {
        if (chapter.aggregate) {
          const segDelta =
            chapter.aggregate.indexOf(segmentOf(a.slug)) -
            chapter.aggregate.indexOf(segmentOf(b.slug));
          if (segDelta !== 0) return segDelta;
        }
        const orderA = orderOf(a);
        const orderB = orderOf(b);
        if (orderA !== orderB) return orderA - orderB;
        return a.title.localeCompare(b.title, "en", { numeric: true });
      });
  }

  /** A chapter's first listed page. */
  function firstPageOfChapter(chapterSlug, allPages) {
    return pagesByChapter(chapterSlug, allPages).find(isListed);
  }

  /**
   * Builds the sidebar item list for a chapter, injecting `group` section
   * headers whenever `sidebarGroup()` changes.
   */
  function sidebarItemsForChapter(chapterSlug, allPages, activeSlug) {
    let prevGroup = null;
    return pagesByChapter(chapterSlug, allPages)
      .filter(isListed)
      .map((p, i) => {
        let group = null;
        const g = sidebarGroup(chapterSlug, p.slug);
        if (g && g !== prevGroup) {
          group = g;
          prevGroup = g;
        }
        return {
          slug: p.slug,
          title: p.title,
          num: String(i + 1).padStart(2, "0"),
          active: p.slug === activeSlug,
          group,
        };
      });
  }

  /** Chapters in shelf order, each paired with its ordered listed pages. */
  function getShelf(allPages, { includeEmpty = false } = {}) {
    const shelf = CHAPTERS.map((chapter) => ({
      ...chapter,
      pages: pagesByChapter(chapter.slug, allPages).filter(isListed),
    }));
    return includeEmpty ? shelf : shelf.filter((c) => c.pages.length > 0);
  }

  /** Flat reading order across the entire manual, for previous / next navigation. */
  function readingOrder(allPages) {
    return getShelf(allPages).flatMap((c) => c.pages);
  }

  /**
   * Previous and next listed pages relative to `slug`.
   *
   * @param {string} slug
   * @param {Array} allPages
   * @param {{ scope?: "all" | "chapter" }} [options]
   */
  function adjacentPages(slug, allPages, { scope = "all" } = {}) {
    if (!slug) return { prev: null, next: null };
    let list;
    if (scope === "chapter") {
      const ch = chapterOf(slug);
      list = ch ? pagesByChapter(ch.slug, allPages).filter(isListed) : [];
    } else {
      list = readingOrder(allPages);
    }
    const at = list.findIndex((p) => p.slug === slug);
    if (at === -1) return { prev: null, next: null };
    return {
      prev: at > 0 ? list[at - 1] : null,
      next: at < list.length - 1 ? list[at + 1] : null,
    };
  }

  /**
   * Build Astro `getStaticPaths()` entries for routed pages plus chapter landing
   * redirects (or bare covers for empty chapters).
   */
  function staticPaths(allPages) {
    const routedPages = allPages.filter(isRouted);
    const routedSlugs = new Set(routedPages.map((p) => p.slug));

    const pagePaths = routedPages.map((press) => ({
      params: { slug: press.slug },
      props: { raw: press.content, page: press, slug: press.slug, redirectTo: undefined },
    }));

    const chapterPaths = CHAPTERS.filter((c) => !routedSlugs.has(c.slug)).map((c) => {
      const first = firstPageOfChapter(c.slug, allPages);
      return {
        params: { slug: c.slug },
        props: first
          ? { raw: "", page: null, slug: c.slug, redirectTo: first.slug }
          : { raw: `# ${c.title}\n\n${c.desc || ""}`, page: null, slug: c.slug, redirectTo: undefined },
      };
    });

    return [...pagePaths, ...chapterPaths];
  }

  /**
   * The manual for AI agents, as providers of the agent contract
   * (`@stnd/modules/agents`): one per chapter in shelf order, each page a link
   * in /llms.txt and a resource readable over /api/mcp (its Markdown source).
   * Listed pages outside every chapter land in an "Other pages" provider.
   *
   * @param {Array} allPages
   * @param {{ basePath?: string, label?: string }} [options]
   */
  function agentProviders(allPages, { basePath = "/manual", label = "Manual" } = {}) {
    const base = String(basePath || "").replace(/\/+$/, "");
    const resource = (page) => ({
      title: page.title,
      url: `${base}/${page.slug}`,
      description: page.frontmatter?.description || page.frontmatter?.summary || "",
      mimeType: "text/markdown",
      read: () => page.body || "",
    });

    const providers = getShelf(allPages).map((chapter) => ({
      section: `${label}: ${chapter.title}`,
      text: chapter.desc,
      resources: chapter.pages.map(resource),
    }));

    const loose = allPages.filter((p) => isListed(p) && p.slug && !chapterOf(p.slug));
    if (loose.length) providers.push({ section: `${label}: Other pages`, resources: loose.map(resource) });
    return providers;
  }

  return {
    chapters: CHAPTERS,
    pillars: PILLARS,
    chapterOf,
    pillarOf,
    pagesByChapter,
    firstPageOfChapter,
    sidebarItemsForChapter,
    getShelf,
    readingOrder,
    adjacentPages,
    staticPaths,
    agentProviders,
  };
}
