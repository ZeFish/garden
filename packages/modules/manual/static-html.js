/**
 * Isomorphic static HTML builder for Standard notes and offline gardens/manuals.
 *
 * Runs with zero Node built-ins (`node:fs` / `node:path`) so both `@stnd/cli`
 * (`stnd press` / `garden`) and Cloudflare Workers (`stnd.gd` export routes)
 * share the exact same HTML rendering, theme compilation, and link rewriting.
 */

import { extractCssVariables } from "@stnd/press";
import {
  parseThemeMarkdown,
  extractThemeTokens,
  formatTokenCssValue,
} from "@stnd/utils/theme-markdown";
import { createManual } from "./engine.js";
import { renderManualPage } from "./render.js";
import { buildSearchIndex } from "./search.js";

/** Escape HTML special characters for safe interpolation in text and attributes. */
export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Prevent a CSS payload from breaking out of an inline `<style>` tag. */
export function safeStyleCss(css) {
  return String(css ?? "").replace(/<\/style/gi, "<\\/style");
}

/**
 * Compile a canonical Standard theme Markdown note (`type: theme`) into plain
 * CSS custom properties and scoped/global CSS rules without requiring Sass.
 *
 * @param {string} themeMarkdown
 * @param {{ themeId?: string }} [options]
 */
export function compileThemeMarkdownToCss(themeMarkdown, { themeId } = {}) {
  if (!themeMarkdown) return "";
  const parsed = parseThemeMarkdown(themeMarkdown, {
    fallbackId: themeId || "",
  });
  const id = String(themeId || parsed.id || "").trim().toLowerCase();
  if (!id) return "";

  const selector =
    parsed.selector || `:root[data-theme="${id}"],\n[data-theme="${id}"]`;
  const blocks = [];

  const tokenEntries = Object.entries(parsed.tokens || {});
  if (tokenEntries.length > 0) {
    const decls = tokenEntries
      .map(([k, v]) => `  --${k}: ${formatTokenCssValue(k, v)};`)
      .join("\n");
    blocks.push(`${selector} {\n${decls}\n}`);
  }

  if (parsed.css) {
    blocks.push(`${selector} {\n${parsed.css}\n}`);
  }

  if (parsed.globalCss) {
    blocks.push(parsed.globalCss);
  }

  return blocks.filter(Boolean).join("\n\n");
}

const NOTE_META_KEYS = new Set([
  "lang",
  "summary",
  "layout",
  "author",
  "date",
  "slug",
  "subtitle",
  "image",
  "cover",
  "icon",
  "updated",
  "published",
  "draft",
  "signal",
  "ink",
  "paper",
]);

/**
 * Compile per-note frontmatter design token overrides (`reading-width`,
 * `color-light-accent`, `stnd_font_size`, `signal`, `ink`, `paper`, etc.)
 * into a `:root { ... }` style rule.
 */
export function compileFrontmatterOverridesToCss(frontmatter = {}) {
  if (!frontmatter || typeof frontmatter !== "object") return "";
  const decls = [];
  const seen = new Set();

  const tokenOverrides = extractThemeTokens(frontmatter);
  for (const [key, val] of Object.entries(tokenOverrides)) {
    if (NOTE_META_KEYS.has(key)) continue;
    const varName = `--${key}`;
    seen.add(varName);
    decls.push(`  ${varName}: ${formatTokenCssValue(key, val)};`);
  }

  const stndVars = extractCssVariables({
    ...frontmatter,
    ...(frontmatter.signal !== undefined ? { stnd_signal: frontmatter.signal } : {}),
    ...(frontmatter.ink !== undefined ? { stnd_ink: frontmatter.ink } : {}),
    ...(frontmatter.paper !== undefined ? { stnd_paper: frontmatter.paper } : {}),
  });
  for (const [varName, val] of Object.entries(stndVars)) {
    if (seen.has(varName) || val === undefined || val === "") continue;
    seen.add(varName);
    decls.push(`  ${varName}: ${val};`);
  }

  return decls.length > 0 ? `:root {\n${decls.join("\n")}\n}` : "";
}

/**
 * Compact layout stylesheet for standalone notes, offline manuals, and
 * offline garden index pages using strictly `@stnd/styles` tokens.
 */
export const MANUAL_SHELL_CSS = `
.stnd-standalone {
  max-width: var(--prose-width);
  margin-inline: auto;
  padding-inline: var(--page-padding);
  padding-block: var(--space-3) var(--space-4);
}
.stnd-back-link {
  display: inline-block;
  margin-block-end: var(--space);
  font-family: var(--font-monospace);
  font-size: var(--scale-d3);
  color: var(--color-muted);
  text-decoration: none;
}
.stnd-back-link:hover { color: var(--color-accent); }
.stnd-manual-shell {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  gap: var(--space-3);
  align-items: start;
  max-width: var(--page-max-width);
  margin-inline: auto;
  padding-inline: var(--page-padding);
  padding-block: var(--space-2) var(--space-4);
}
.stnd-manual-shell > aside {
  position: sticky;
  top: var(--space-2);
  max-height: calc(100dvh - var(--space-4));
  overflow-y: auto;
  padding-inline-end: var(--space);
  border-inline-end: var(--border);
}
.stnd-manual-shell > article {
  min-width: 0;
  max-width: var(--prose-width);
}
.stnd-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-d2);
}
.stnd-sidebar details {
  border-block-end: var(--border);
  padding-block-end: var(--space-d2);
}
.stnd-sidebar details:last-child { border-block-end: 0; }
.stnd-sidebar summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  list-style: none;
  font-size: var(--scale-d2);
  font-weight: var(--font-weight-semibold);
  color: var(--color-foreground);
  padding-block: var(--space-d4);
}
.stnd-sidebar summary::-webkit-details-marker { display: none; }
.stnd-sidebar summary::after {
  content: "+";
  font-family: var(--font-monospace);
  color: var(--color-subtle);
}
.stnd-sidebar details[open] > summary::after { content: "−"; }
.stnd-sidebar ul {
  list-style: none;
  margin: var(--space-d4) 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-d8);
}
.stnd-sidebar a {
  display: block;
  padding: var(--space-d6) var(--space-d3);
  border-radius: var(--radius-sm);
  font-size: var(--scale-d2);
  line-height: var(--line-height-compact);
  color: var(--color-muted);
  text-decoration: none;
  border-inline-start: var(--stroke-width-lg) solid transparent;
}
.stnd-sidebar a:hover {
  color: var(--color-foreground);
  background-color: var(--color-hover);
}
.stnd-sidebar a[aria-current="page"] {
  color: var(--color-accent);
  font-weight: var(--font-weight-semibold);
  background-color: var(--color-surface);
  border-inline-start-color: var(--color-accent);
}
.stnd-eyebrow {
  font-family: var(--font-monospace);
  font-size: var(--scale-d3);
  letter-spacing: var(--tracking-wider);
  text-transform: uppercase;
  color: var(--color-accent);
  margin: 0 0 var(--space-d3);
}
.stnd-page-head { margin-block-end: var(--space-2); }
.stnd-page-head h1 {
  margin: 0 0 var(--space-d2);
  text-wrap: balance;
}
.stnd-lead {
  color: var(--color-muted);
  margin: 0;
  text-wrap: pretty;
}
.stnd-toc {
  background-color: var(--color-surface-raised);
  border: var(--border);
  border-radius: var(--radius);
  padding: var(--space-d2) var(--space);
  margin-block-end: var(--space-2);
}
.stnd-toc summary {
  cursor: pointer;
  font-family: var(--font-monospace);
  font-size: var(--scale-d3);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
  color: var(--color-muted);
}
.stnd-toc ul {
  list-style: none;
  margin: var(--space-d2) 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-d6);
}
.stnd-toc li[data-depth="3"] { padding-inline-start: var(--space); }
.stnd-toc a {
  font-size: var(--scale-d3);
  color: var(--color-muted);
  text-decoration: none;
}
.stnd-toc a:hover { color: var(--color-accent); text-decoration: underline; }
.stnd-pager {
  display: flex;
  justify-content: space-between;
  gap: var(--space);
  margin-block-start: var(--space-4);
  padding-block-start: var(--space-2);
  border-block-start: var(--border);
}
.stnd-pager a {
  display: flex;
  flex-direction: column;
  gap: var(--space-d4);
  padding: var(--space-d2) var(--space);
  border-radius: var(--radius);
  border: var(--border);
  background-color: var(--color-surface-raised);
  text-decoration: none;
  color: var(--color-foreground);
  max-width: 48%;
}
.stnd-pager a:hover {
  border-color: var(--color-accent);
  background-color: var(--color-hover);
}
.stnd-pager a[rel="next"] { text-align: end; margin-inline-start: auto; }
.stnd-pager-label {
  font-family: var(--font-monospace);
  font-size: var(--scale-d3);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
  color: var(--color-subtle);
}
.stnd-pager-title {
  font-size: var(--scale-d2);
  font-weight: var(--font-weight-semibold);
}
.stnd-garden-index {
  max-width: var(--container-5xl);
  margin-inline: auto;
  padding-inline: var(--page-padding);
  padding-block: var(--space-3) var(--space-4);
}
.stnd-garden-filter {
  width: 100%;
  max-width: var(--container-lg);
  margin-block: var(--space) var(--space-2);
  padding: var(--space-d2) var(--space);
  border: var(--border);
  border-radius: var(--radius);
  background-color: var(--color-surface);
  color: var(--color-foreground);
}
.stnd-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: var(--space);
  margin-block-end: var(--space-3);
}
.stnd-card {
  display: block;
  padding: var(--space);
  border: var(--border);
  border-radius: var(--radius);
  background-color: var(--color-surface-raised);
  text-decoration: none;
  color: var(--color-foreground);
}
.stnd-card:hover {
  border-color: var(--color-accent);
  background-color: var(--color-hover);
}
.stnd-card h3 {
  margin: 0 0 var(--space-d4);
  font-size: var(--scale);
}
.stnd-card p {
  margin: 0;
  font-size: var(--scale-d2);
  color: var(--color-muted);
}
.stnd-colophon {
  margin-block-start: var(--space-4);
  padding-block-start: var(--space);
  border-block-start: var(--border);
  font-family: var(--font-monospace);
  font-size: var(--scale-d3);
  color: var(--color-subtle);
}
@media (max-width: 820px) {
  .stnd-manual-shell {
    grid-template-columns: 1fr;
    gap: var(--space-2);
  }
  .stnd-manual-shell > aside {
    position: static;
    max-height: none;
    border-inline-end: 0;
    border-block-end: var(--border);
    padding-inline-end: 0;
    padding-block-end: var(--space);
  }
}
`.trim();

function renderTocHtml(headings) {
  if (!headings || headings.length < 2) return "";
  const items = headings
    .map(
      (h) =>
        `<li data-depth="${Number(h.depth) || 2}"><a href="#${escapeHtml(h.slug)}">${escapeHtml(h.text)}</a></li>`,
    )
    .join("");
  return `<nav class="stnd-toc" aria-label="On this page"><details open><summary>On this page (${headings.length})</summary><ul>${items}</ul></details></nav>`;
}

/**
 * Render a complete standalone `<!doctype html>` document with Standard typography,
 * theme variables, per-note token overrides, optional sidebar, TOC, and pager.
 */
export function renderStandaloneHtml({
  title = "Untitled",
  description = "",
  html = "",
  theme = "standard",
  lang = "en",
  standardCss = "",
  themeCss = "",
  noteCss = "",
  extraCss = "",
  cssHrefs = [],
  headings = [],
  showToc = true,
  sidebarHtml = "",
  pagerHtml = "",
  eyebrow = "",
  backLink = null,
  footerNote = "",
} = {}) {
  const safeTitle = escapeHtml(title || "Untitled");
  const safeDesc = description ? escapeHtml(description) : "";
  const safeTheme = escapeHtml(theme || "standard");
  const safeLang = escapeHtml(lang || "en");

  const styles = [];
  if (cssHrefs.length > 0) {
    for (const href of cssHrefs) {
      styles.push(`<link rel="stylesheet" href="${escapeHtml(href)}">`);
    }
  } else {
    if (standardCss) styles.push(`<style data-stnd="styles">\n${safeStyleCss(standardCss)}\n</style>`);
    if (themeCss) styles.push(`<style data-stnd="theme">\n${safeStyleCss(themeCss)}\n</style>`);
    styles.push(`<style data-stnd="shell">\n${safeStyleCss(MANUAL_SHELL_CSS)}\n</style>`);
  }
  if (noteCss) styles.push(`<style data-stnd="note-tokens">\n${safeStyleCss(noteCss)}\n</style>`);
  if (extraCss) styles.push(`<style data-stnd="extra">\n${safeStyleCss(extraCss)}\n</style>`);

  const tocHtml = showToc ? renderTocHtml(headings) : "";
  const headerHtml = [
    eyebrow ? `<p class="stnd-eyebrow">${escapeHtml(eyebrow)}</p>` : "",
    `<h1>${safeTitle}</h1>`,
    description ? `<p class="stnd-lead">${safeDesc}</p>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const backHtml = backLink
    ? `<a class="stnd-back-link" href="${escapeHtml(backLink.href)}">&larr; ${escapeHtml(backLink.label)}</a>`
    : "";

  const footerHtml = footerNote
    ? `<footer class="stnd-colophon">${escapeHtml(footerNote)}</footer>`
    : "";

  const articleInner = `
    ${backHtml}
    <header class="stnd-page-head">${headerHtml}</header>
    ${tocHtml}
    <div class="prose rhythm">
      ${html}
    </div>
    ${pagerHtml}
    ${footerHtml}
  `.trim();

  const bodyContent = sidebarHtml
    ? `<div class="stnd-manual-shell"><aside>${sidebarHtml}</aside><article>${articleInner}</article></div>`
    : `<main class="stnd-standalone"><article>${articleInner}</article></main>`;

  return `<!doctype html>
<html lang="${safeLang}" data-theme="${safeTheme}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  ${safeDesc ? `<meta name="description" content="${safeDesc}">` : ""}
  ${styles.join("\n  ")}
</head>
<body>
  ${bodyContent}
</body>
</html>
`;
}

/**
 * Compute a POSIX relative path from `fromFile` to `toFile` (both relative to
 * site root, e.g. `relPath("start/intro.html", "assets/standard.css")` → `"../assets/standard.css"`).
 */
export function relPath(fromFile, toFile) {
  const fromParts = String(fromFile || "").replace(/^\/+/, "").split("/").slice(0, -1);
  const toParts = String(toFile || "").replace(/^\/+/, "").split("/");
  let common = 0;
  while (
    common < fromParts.length &&
    common < toParts.length - 1 &&
    fromParts[common] === toParts[common]
  ) {
    common++;
  }
  const ups = Array(fromParts.length - common).fill("..");
  const rest = toParts.slice(common);
  return [...ups, ...rest].join("/") || ".";
}

/**
 * Rewrite internal `<a href="...">` links inside rendered HTML to relative `.html`
 * paths so an exported static site works offline over `file://` as well as HTTP.
 *
 * @param {string} html
 * @param {string} currentFile
 * @param {Map<string, string>} slugToFile
 */
export function rewriteInternalLinks(html, currentFile, slugToFile) {
  return String(html || "").replace(
    /(<a\b[^>]*\bhref=["'])([^"']+)(["'])/gi,
    (full, prefix, rawHref, suffix) => {
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        /^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(rawHref)
      ) {
        return full;
      }
      const [pathPart, hashPart = ""] = rawHref.split("#");
      const normalized = pathPart
        .replace(/^\.\//, "")
        .replace(/^\/+/, "")
        .replace(/^manual\//, "")
        .replace(/\/+$/, "")
        .replace(/\.md$/i, "")
        .replace(/\.html$/i, "");
      const targetFile = slugToFile.get(normalized);
      if (!targetFile) return full;
      const rel = relPath(currentFile, targetFile);
      const hash = hashPart ? `#${hashPart}` : "";
      return `${prefix}${rel}${hash}${suffix}`;
    },
  );
}

function titleFromSegment(seg) {
  return String(seg || "General")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function deriveAutoChapters(pages, hasNested) {
  if (!hasNested) {
    return [{ slug: "notes", title: "Notes" }];
  }
  const seen = new Map();
  for (const p of pages) {
    const seg = p.slug.includes("/") ? p.slug.split("/")[0] : "general";
    if (!seen.has(seg)) {
      seen.set(seg, { slug: seg, title: titleFromSegment(seg) });
    }
  }
  return Array.from(seen.values());
}

function renderSidebarHtml(manual, pages, currentSlug, currentFile, slugToFile) {
  const activeChapter = currentSlug ? manual.chapterOf(currentSlug)?.slug : undefined;
  const shelf = manual.getShelf(pages);
  const groups = shelf
    .map((ch) => {
      const open = !activeChapter || ch.slug === activeChapter;
      const items = manual
        .sidebarItemsForChapter(ch.slug, pages, currentSlug)
        .map((item) => {
          const target = slugToFile.get(item.slug) || `${item.slug}.html`;
          const href = escapeHtml(relPath(currentFile, target));
          const current = item.active ? ' aria-current="page"' : "";
          return `<li><a href="${href}"${current}>${escapeHtml(item.title)}</a></li>`;
        })
        .join("");
      return `<details${open ? " open" : ""}><summary>${escapeHtml(ch.title)}</summary><ul>${items}</ul></details>`;
    })
    .join("");
  return `<nav class="stnd-sidebar" aria-label="Manual navigation">${groups}</nav>`;
}

function renderPagerHtml(prev, next, currentFile, slugToFile) {
  if (!prev && !next) return "";
  const prevLink = prev
    ? `<a rel="prev" href="${escapeHtml(relPath(currentFile, slugToFile.get(prev.slug) || `${prev.slug}.html`))}"><span class="stnd-pager-label">&larr; Previous</span><span class="stnd-pager-title">${escapeHtml(prev.title)}</span></a>`
    : "<span></span>";
  const nextLink = next
    ? `<a rel="next" href="${escapeHtml(relPath(currentFile, slugToFile.get(next.slug) || `${next.slug}.html`))}"><span class="stnd-pager-label">Next &rarr;</span><span class="stnd-pager-title">${escapeHtml(next.title)}</span></a>`
    : "<span></span>";
  return `<nav class="stnd-pager" aria-label="Pagination">${prevLink}${nextLink}</nav>`;
}

function renderIndexPage({
  title,
  description,
  theme,
  standardCss,
  themeCss,
  cssAssets,
  inlineCss,
  shelf,
  slugToFile,
  footerNote,
  lang,
}) {
  const sectionsHtml = shelf
    .map((ch) => {
      const cards = ch.pages
        .map((p) => {
          const href = escapeHtml(slugToFile.get(p.slug) || `${p.slug}.html`);
          const desc = p.frontmatter?.description || p.frontmatter?.summary || "";
          const searchBlob = escapeHtml(`${p.title} ${desc}`.toLowerCase());
          return `<a class="stnd-card" href="${href}" data-stnd-card="${searchBlob}"><h3>${escapeHtml(p.title)}</h3>${desc ? `<p>${escapeHtml(desc)}</p>` : ""}</a>`;
        })
        .join("");
      return `<section data-stnd-section><h2>${escapeHtml(ch.title)}</h2><div class="stnd-card-grid">${cards}</div></section>`;
    })
    .join("\n");

  const filterScript = `<script>
(() => {
  const input = document.getElementById("stnd-index-filter");
  if (!input) return;
  const sections = Array.from(document.querySelectorAll("[data-stnd-section]"));
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    for (const sec of sections) {
      let visible = 0;
      for (const card of sec.querySelectorAll("[data-stnd-card]")) {
        const match = !q || (card.getAttribute("data-stnd-card") || "").includes(q);
        card.style.display = match ? "" : "none";
        if (match) visible++;
      }
      sec.style.display = visible > 0 ? "" : "none";
    }
  });
})();
</script>`;

  const styles = [];
  if (!inlineCss && cssAssets.length > 0) {
    for (const asset of cssAssets) {
      styles.push(`<link rel="stylesheet" href="${escapeHtml(asset)}">`);
    }
  } else {
    if (standardCss) styles.push(`<style data-stnd="styles">\n${safeStyleCss(standardCss)}\n</style>`);
    if (themeCss) styles.push(`<style data-stnd="theme">\n${safeStyleCss(themeCss)}\n</style>`);
    styles.push(`<style data-stnd="shell">\n${safeStyleCss(MANUAL_SHELL_CSS)}\n</style>`);
  }

  return `<!doctype html>
<html lang="${escapeHtml(lang)}" data-theme="${escapeHtml(theme || "standard")}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  ${description ? `<meta name="description" content="${escapeHtml(description)}">` : ""}
  ${styles.join("\n  ")}
</head>
<body>
  <main class="stnd-garden-index prose">
    <header class="stnd-page-head">
      <h1>${escapeHtml(title)}</h1>
      ${description ? `<p class="stnd-lead">${escapeHtml(description)}</p>` : ""}
    </header>
    <input id="stnd-index-filter" class="stnd-garden-filter" type="search" placeholder="Filter notes..." aria-label="Filter notes">
    ${sectionsHtml}
    ${footerNote ? `<footer class="stnd-colophon">${escapeHtml(footerNote)}</footer>` : ""}
  </main>
  ${filterScript}
</body>
</html>
`;
}

/**
 * Build a complete offline static HTML site (pages, shared CSS assets, index,
 * and search index) from an array of Press pages.
 *
 * @param {Array} pages
 * @param {object} [options]
 * @returns {Promise<Map<string, string>>}
 */
export async function buildStaticSiteFiles(
  pages,
  {
    title = "Standard Garden",
    description = "",
    theme = "documentation",
    standardCss = "",
    themeCss = "",
    resolveThemeCss = null,
    chapters = null,
    mode = "auto",
    inlineCss = false,
    includeSearch = true,
    lang = "en",
    footerNote = "",
  } = {},
) {
  const files = new Map();
  const routedPages = (pages || []).filter((p) => p.routed !== false);
  const listedPages = routedPages.filter((p) => p.listed !== false);

  const hasNested = listedPages.some((p) => String(p.slug || "").includes("/"));
  const resolvedMode =
    mode === "manual" || mode === "garden" ? mode : hasNested ? "manual" : "garden";

  let resolvedChapters = chapters;
  if (!resolvedChapters) {
    resolvedChapters =
      resolvedMode === "manual"
        ? deriveAutoChapters(listedPages, hasNested)
        : [{ slug: "notes", title: "Notes" }];
  }

  // In flat garden mode with auto-derived single chapter, map pages cleanly into that chapter
  const useSingleFlatChapter =
    !chapters && resolvedMode === "garden" && !hasNested;
  const manual = createManual({
    chapters: resolvedChapters,
  });

  // Map every routed page to a deterministic output HTML path
  const slugToFile = new Map();
  const usedFiles = new Set();
  for (const page of routedPages) {
    const clean = String(page.slug || "note")
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.md$/i, "");
    let candidate = clean === "index" ? "index.html" : `${clean || "note"}.html`;
    if (usedFiles.has(candidate)) {
      candidate = `${clean}-page.html`;
    }
    usedFiles.add(candidate);
    slugToFile.set(page.slug, candidate);
    if (clean !== page.slug) slugToFile.set(clean, candidate);
  }

  const cssAssets = [];
  if (!inlineCss) {
    if (standardCss) {
      files.set("assets/standard.css", standardCss);
      cssAssets.push("assets/standard.css");
    }
    if (themeCss) {
      files.set("assets/theme.css", themeCss);
      cssAssets.push("assets/theme.css");
    }
    files.set("assets/manual.css", MANUAL_SHELL_CSS);
    cssAssets.push("assets/manual.css");
  }

  const flatManualAdapter = useSingleFlatChapter
    ? {
        ...manual,
        chapterOf: () => resolvedChapters[0],
        pagesByChapter: (_chSlug, all) =>
          [...all].sort((a, b) => {
            const oa = Number(a.frontmatter?.order);
            const ob = Number(b.frontmatter?.order);
            const fa = Number.isFinite(oa) ? oa : Infinity;
            const fb = Number.isFinite(ob) ? ob : Infinity;
            if (fa !== fb) return fa - fb;
            return a.title.localeCompare(b.title, "en", { numeric: true });
          }),
        getShelf: (all) => [
          {
            ...resolvedChapters[0],
            pages: [...all]
              .filter((p) => p.listed !== false)
              .sort((a, b) => {
                const oa = Number(a.frontmatter?.order);
                const ob = Number(b.frontmatter?.order);
                const fa = Number.isFinite(oa) ? oa : Infinity;
                const fb = Number.isFinite(ob) ? ob : Infinity;
                if (fa !== fb) return fa - fb;
                return a.title.localeCompare(b.title, "en", { numeric: true });
              }),
          },
        ],
        adjacentPages: (slug, all) => {
          const ordered = [...all]
            .filter((p) => p.listed !== false)
            .sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
          const idx = ordered.findIndex((p) => p.slug === slug);
          if (idx === -1) return { prev: null, next: null };
          return {
            prev: idx > 0 ? ordered[idx - 1] : null,
            next: idx < ordered.length - 1 ? ordered[idx + 1] : null,
          };
        },
      }
    : manual;

  for (const page of routedPages) {
    const outFile = slugToFile.get(page.slug) || `${page.slug}.html`;
    const rendered = await renderManualPage(page.content, { stripH1: true });
    const linkedHtml = rewriteInternalLinks(rendered.html, outFile, slugToFile);

    const pageTheme = rendered.frontmatter.theme || theme;
    let perPageThemeCss = "";
    if (
      pageTheme &&
      pageTheme !== theme &&
      typeof resolveThemeCss === "function"
    ) {
      perPageThemeCss = (await resolveThemeCss(pageTheme)) || "";
    }
    const noteCss = compileFrontmatterOverridesToCss(rendered.frontmatter);

    const { prev, next } = flatManualAdapter.adjacentPages(page.slug, routedPages);
    const pagerHtml = renderPagerHtml(prev, next, outFile, slugToFile);
    const chapter = flatManualAdapter.chapterOf(page.slug);
    const sidebarHtml =
      resolvedMode === "manual"
        ? renderSidebarHtml(
            flatManualAdapter,
            routedPages,
            page.slug,
            outFile,
            slugToFile,
          )
        : "";
    const backLink =
      resolvedMode === "garden"
        ? { href: relPath(outFile, "index.html"), label: `Back to ${title}` }
        : null;
    const cssHrefs = inlineCss
      ? []
      : cssAssets.map((asset) => relPath(outFile, asset));

    const docHtml = renderStandaloneHtml({
      title: rendered.title || page.title,
      description: rendered.description,
      html: linkedHtml,
      theme: pageTheme,
      lang,
      standardCss: inlineCss ? standardCss : "",
      themeCss: inlineCss ? perPageThemeCss || themeCss : "",
      noteCss,
      extraCss: !inlineCss ? perPageThemeCss : "",
      cssHrefs,
      headings: rendered.headings,
      showToc: rendered.headings.length >= 2,
      sidebarHtml,
      pagerHtml,
      eyebrow: chapter?.title || "",
      backLink,
      footerNote,
    });

    files.set(outFile, docHtml);
  }

  if (!files.has("index.html")) {
    const shelf = flatManualAdapter.getShelf(routedPages);
    files.set(
      "index.html",
      renderIndexPage({
        title,
        description,
        theme,
        standardCss,
        themeCss,
        cssAssets,
        inlineCss,
        shelf,
        slugToFile,
        footerNote,
        lang,
      }),
    );
  }

  if (includeSearch) {
    const searchEntries = buildSearchIndex(listedPages, {
      basePath: "",
      trailingSlash: false,
    }).map((entry) => ({
      ...entry,
      url: slugToFile.get(entry.slug) || `${entry.slug}.html`,
    }));
    files.set("search-index.json", JSON.stringify(searchEntries, null, 2));
  }

  return files;
}
