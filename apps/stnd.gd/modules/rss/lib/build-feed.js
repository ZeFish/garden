/**
 * Articles RSS Feed — build logic
 *
 * Turns a set of `@stnd/loader-vault` entries into an RSS 2.0 XML string.
 * Kept separate from the route so the route stays a thin HTTP adapter
 * (project rule: `.astro`/route files hold no logic).
 */

import { escapeXml } from "@stnd/utils";
import { createExcerpt } from "@stnd/utils/excerpt";
import { isPublishLive } from "@modules/core/models/publish";

// Personal-domain fallback for entries missing an explicit `garden-url` —
// these vault notes are dogfooded to Francis's custom domain (see root
// README's "Custom-domain home" note and each article's own `garden-url`).
const FALLBACK_BASE_URL = "https://francisfontaine.com";

const IMAGE_MIME_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
};

const DESCRIPTION_MAX_CHARS = 300;

/**
 * An "article" for this feed: tagged `article`, `visibility: public`, and
 * live right now per the shared `isPublishLive` gate (`@modules/core/models/
 * publish` — the single place that decides `publish:` liveness across
 * stnd.gd, D1-backed Garden notes included).
 */
export function isFeedArticle(entry, now = new Date()) {
  const data = entry.data || {};
  if (data.visibility !== "public") return false;
  if (!Array.isArray(data.tags) || !data.tags.includes("article"))
    return false;

  return isPublishLive(data.publish, now);
}

/**
 * The date to sort by and announce as `pubDate`: the `publish:` date when
 * there is one, else `created` — mirrors the D1 side's GARDEN_ORDER_EXPR
 * fallback so a `publish: true` article (live, but no date of its own)
 * still gets a sensible position instead of an invalid date.
 */
function effectiveDate(entry) {
  const data = entry.data || {};
  const publishDate = new Date(data.publish);
  if (!isNaN(publishDate.getTime())) return publishDate;
  return new Date(data.created);
}

function resolveLink(entry) {
  const data = entry.data || {};
  if (data["garden-url"]) return data["garden-url"];
  const path = data.permalink || entry.url;
  return `${FALLBACK_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function truncateAtWordBoundary(text, maxChars) {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 0 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

/**
 * Description fallback chain: explicit frontmatter field → text before an
 * `::excerpt` marker → first paragraph — the last two are already exactly
 * what `createExcerpt` extracts, so we just add the RSS-specific char cap.
 */
function resolveDescription(entry) {
  const explicit = entry.data?.description;
  if (explicit) return truncateAtWordBoundary(String(explicit).trim(), DESCRIPTION_MAX_CHARS);

  const extracted = createExcerpt(entry.body, { length: 10000 });
  return truncateAtWordBoundary(extracted, DESCRIPTION_MAX_CHARS);
}

/**
 * First image referenced in the raw markdown body, as a directly-usable
 * `{ url, type }` pair. Only `![alt](https://...)` markdown images qualify
 * — Obsidian `![[embed]]` targets are local vault files with no public URL
 * in this app, so they're intentionally skipped rather than fabricated.
 */
function resolveEnclosure(body) {
  if (!body) return null;
  const match = body.match(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/);
  if (!match) return null;

  const url = match[1];
  const extMatch = url.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const type = extMatch ? IMAGE_MIME_TYPES[extMatch[1].toLowerCase()] : null;
  return type ? { url, type } : null;
}

function buildItem(entry) {
  const link = resolveLink(entry);
  const pubDate = effectiveDate(entry).toUTCString();
  const description = resolveDescription(entry);
  const enclosure = resolveEnclosure(entry.body);
  const language = entry.data.lang || "fr";

  return `    <item>
      <title>${escapeXml(entry.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(description)}</description>
${enclosure ? `      <enclosure url="${escapeXml(enclosure.url)}" type="${enclosure.type}" />\n` : ""}      <language>${escapeXml(language)}</language>
    </item>`;
}

/**
 * Build the full RSS 2.0 document for the given vault entries.
 *
 * @param {Array} entries - `vault.entries` from `@stnd/loader-vault`.
 * @param {Date} [now] - injectable for tests.
 */
export function buildArticlesFeed(entries, now = new Date()) {
  const articles = entries
    .filter((entry) => isFeedArticle(entry, now))
    .sort((a, b) => effectiveDate(b) - effectiveDate(a));

  const feedUrl = `${FALLBACK_BASE_URL}/rss.xml`;
  const items = articles.map(buildItem).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Francis Fontaine — Articles</title>
    <link>${FALLBACK_BASE_URL}</link>
    <description>Code, craft, and slow technology — articles from the Carrière vault.</description>
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
    <language>fr</language>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}
