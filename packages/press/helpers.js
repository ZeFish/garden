/**
 * @stnd/press — Lightweight Helpers
 *
 * Pure utility functions for content analysis, preview generation,
 * frontmatter parsing, and metadata extraction.
 *
 * These functions have NO heavy dependencies (no markdown-it, prismjs,
 * linkedom, or dompurify). Import from "@stnd/press/helpers" instead of
 * "@stnd/press" when you only need these utilities — it avoids pulling
 * the entire rendering engine into your bundle.
 *
 * The full Press class and rendering pipeline remain in press.js.
 */

import { parse as parseYAML } from "yaml";
import { createExcerpt } from "@stnd/utils/excerpt";

export { createExcerpt };

// ─── Frontmatter ─────────────────────────────────────────────────

/**
 * Parse YAML frontmatter from markdown content.
 * Returns { body, frontmatter } where body is the content without frontmatter.
 */
export function parseFrontmatter(content) {
  let body = content;
  const frontmatter = {};

  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match =
    typeof content === "string" ? content.match(frontmatterRegex) : null;

  if (match) {
    const frontmatterText = match[1];
    try {
      const parsed = parseYAML(frontmatterText);
      if (parsed && typeof parsed === "object") {
        Object.assign(frontmatter, parsed);
      }
    } catch (error) {
      console.warn("Failed to parse YAML frontmatter:", error.message);
    }
    body = content.replace(match[0], "").trim();
  }

  return { body, frontmatter };
}

// ─── Title Extraction ────────────────────────────────────────────

/**
 * Extract a title from raw markdown content.
 * Priority: frontmatter title → first heading → first non-rule line.
 */
export function extractTitleFromContent(content) {
  if (!content || typeof content !== "string") return null;

  let text = content;
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line);

  let inFrontmatter = false;
  const contentLines = [];

  for (const line of lines) {
    if (line === "---") {
      inFrontmatter = !inFrontmatter;
      continue;
    }

    if (inFrontmatter) {
      if (line.startsWith("title:")) {
        const titleValue = line
          .substring(6)
          .replace(/^['"]|['"]$/g, "")
          .trim();
        if (titleValue) {
          return titleValue;
        }
        // an empty title in frontmatter is a signal to not generate a title from content
        return null;
      }
    } else {
      contentLines.push(line);
    }
  }

  for (const line of contentLines) {
    if (line.startsWith("#")) {
      return line
        .replace(/^#+\s*/, "")
        .trim()
        .substring(0, 80);
    }
  }

  for (const line of contentLines) {
    if (
      !line.match(/^[-*_]{3,}$/) &&
      !line.match(/^!\[.*\]\(.*\)/) &&
      !line.match(/^!\[\[.*\]\]/)
    ) {
      return line.substring(0, 80);
    }
  }

  return null;
}

// ─── Preview / Excerpt ───────────────────────────────────────────

/**
 * Create a plain-text preview (excerpt) from markdown content.
 *
 * Optimized for performance:
 * - Combined multiple regex replacements into single passes
 * - Optimized paragraph extraction (avoid split, use match)
 */

export const createPreview = createExcerpt;
export const excerpt = createExcerpt;

export const press = {
  excerpt: createExcerpt,
};

// ─── Reading Time ────────────────────────────────────────────────

/**
 * Estimate reading time for a block of text.
 */
export function getReadingTime(text) {
  if (!text) return "";
  const wordsPerMinute = 225;
  const wordCount = text.split(/\s+/g).length;
  const minutes = Math.floor(wordCount / wordsPerMinute);

  if (minutes <= 1) return "1 min";
  return `${minutes} mins`;
}

// ─── Frontmatter Enrichment ──────────────────────────────────────

/**
 * Enrich frontmatter with computed metadata (reading time, word count, title, lang).
 */
export function applyFrontmatterEnrichment({
  frontmatter,
  content,
  locale,
  visitor,
}) {
  const enriched = { ...frontmatter };

  if (!enriched.readingTime) {
    enriched.readingTime = getReadingTime(content);
  }

  if (content) {
    const words = content.replace(/^﻿?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, "").split(/\s+/g).length;
    enriched.wordCount = words;
  }

  if (!enriched.title) {
    enriched.title = extractTitleFromContent(content);
  }

  if (!enriched.lang) {
    enriched.lang = locale;
  }

  return enriched;
}

// ─── CSS Bridge ──────────────────────────────────────────────────

/**
 * Convert frontmatter `stnd_*` keys to CSS custom properties.
 * e.g. `stnd_font_size: "18px"` → `{ "--font-size": "18px" }`
 */
export function extractCssVariables(frontmatter = {}) {
  const cssVars = {};
  if (!frontmatter) return cssVars;

  Object.entries(frontmatter).forEach(([key, value]) => {
    if (key.startsWith("stnd_")) {
      const varName = `--${key.slice(5).replace(/_/g, "-")}`;
      cssVars[varName] = String(value);
    }
  });

  return cssVars;
}

// ─── OG Image ────────────────────────────────────────────────────

/**
 * Generate an OpenGraph image URL from note metadata.
 */
export function generateOgImageUrl(params) {
  const { title, theme, author, date } = params;
  const config =
    typeof globalThis !== "undefined" ? globalThis.__STANDARD_CONFIG__ : null;
  const baseUrl = config?.site?.url || "";

  const safeTitle = title || "Untitled";
  const safeTheme = theme || "garden";

  const urlParams = new URLSearchParams({
    title: safeTitle,
    theme: safeTheme,
  });

  if (author) urlParams.set("author", author);
  if (date) urlParams.set("date", date);

  const prefix = baseUrl || "";
  return `${prefix}/api/og.png?${urlParams.toString()}`;
}

// ─── Slug Derivation ─────────────────────────────────────────────

/**
 * Derive a URL slug from a markdown file path and frontmatter.
 *
 * FALLBACK only — used when no slug is passed via `new Press(body, { slug })`.
 * When a content system already knows a note's slug (the vault loader, a DB),
 * it must pass it in; this path-based derivation is for loose globs (e.g. the
 * manual) and would otherwise diverge from a loader's flat/title-based slug.
 *
 * Priority: frontmatter.permalink → file path relative to content/.
 * Returns `undefined` for root pages (index), a clean slug string otherwise.
 *
 * @param {string} filepath - The file path (e.g. "./content/docs/intro.md")
 * @param {object} [frontmatter] - Parsed frontmatter object
 * @returns {string|undefined}
 *
 * @example
 *   deriveSlug("./content/guides/setup.md")        // "guides/setup"
 *   deriveSlug("./content/index.md")                // undefined (root)
 *   deriveSlug("./content/about.md", { permalink: "/a-propos" }) // "a-propos"
 */
export function deriveSlug(filepath, frontmatter = {}) {
  let slug = frontmatter.permalink;

  if (!slug) {
    const relativePath = filepath
      .replace(/^.*(?:content|Manual)\//, "")
      .replace(/\/index\.md$/, "")
      .replace(/\.md$/, "");

    if (relativePath === "" || relativePath === "index") {
      slug = undefined;
    } else {
      slug = relativePath;
    }
  }

  if (slug) {
    slug = slug.replace(/^\/+|\/+$/g, "");
  }

  return slug;
}

// ─── Heading Index ───────────────────────────────────────────────
export function shouldShowIndex(headings) {
  return headings && headings.length > 3;
}

/**
 * Remove the live half of every ```example fence (the `.stnd-doc-live` stage)
 * from rendered HTML.
 *
 * An example may contain headings; they are demonstration, not structure, so a
 * table of contents built from the page must not list them. The stage is a
 * <div> that can itself contain <div>s (callouts, columns…), so this walks the
 * nesting instead of matching the first </div>.
 */
export function stripLiveExamples(html) {
  const OPEN = '<div class="stnd-doc-live">';
  let out = "";
  let i = 0;
  while (i < html.length) {
    const start = html.indexOf(OPEN, i);
    if (start === -1) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, start);
    const tag = /<(\/?)div\b[^>]*>/g;
    tag.lastIndex = start + OPEN.length;
    let depth = 1;
    let m;
    while (depth > 0 && (m = tag.exec(html)) !== null) depth += m[1] ? -1 : 1;
    i = depth === 0 ? tag.lastIndex : html.length;
  }
  return out;
}
// ─── Video Helpers ───────────────────────────────────────────────

/**
 * Extract a YouTube video ID from common URL formats.
 * Returns `null` when the URL is not a recognised YouTube link.
 */
export function extractYouTubeId(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (
      (u.hostname === "www.youtube.com" || u.hostname === "youtube.com") &&
      u.searchParams.has("v")
    )
      return u.searchParams.get("v");
    if (u.hostname === "youtu.be")
      return u.pathname.slice(1).split("/")[0] || null;
    if (
      (u.hostname === "www.youtube.com" || u.hostname === "youtube.com") &&
      u.pathname.startsWith("/embed/")
    )
      return u.pathname.split("/")[2] || null;
  } catch {}
  return null;
}

/**
 * Extract a Vimeo video ID from common URL formats.
 */
export function extractVimeoId(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname === "vimeo.com" || u.hostname === "www.vimeo.com") {
      const segments = u.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last && /^\d+$/.test(last)) return last;
    }
    if (u.hostname === "player.vimeo.com" && u.pathname.startsWith("/video/"))
      return u.pathname.split("/")[2] || null;
  } catch {}
  return null;
}
