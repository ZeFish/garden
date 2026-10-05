/**
 * RSS Feed Endpoint
 *
 * Generates RSS 2.0 feed for a user's public notes.
 * Accessible at: /feed/@username
 */

import Log from "@stnd/log";
import Author from "@modules/core/models/Author";

const log = Log({ scope: "RSS-Feed" });

export const prerender = false;

function escapeXml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatRssDate(dateString) {
  if (!dateString) return new Date().toUTCString();
  return new Date(dateString).toUTCString();
}

function generateRss({
  title,
  description,
  link,
  feedUrl,
  notes,
  username,
  baseUrl,
}) {
  const now = new Date().toUTCString();

  const items = notes
    .map((note) => {
      const canonical = note.url?.canonical || (note.slug ? `/@${username}/${note.slug}` : null);
      if (!canonical) return null;
      const noteUrl = `${baseUrl}${canonical}`;
      let description = note.excerpt || "";

      if (!description && note.content) {
        const firstPara = note.content.split("\n\n")[0];
        description =
          firstPara.length > 200
            ? firstPara.substring(0, 200) + "..."
            : firstPara;
      }

      return `    <item>
      <title>${escapeXml(note.title || "Untitled")}</title>
      <link>${escapeXml(noteUrl)}</link>
      <guid isPermaLink="true">${escapeXml(noteUrl)}</guid>
      <pubDate>${formatRssDate(note.created_at)}</pubDate>
      <description>${escapeXml(description)}</description>
    </item>`;
    })
    .filter(Boolean)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(link)}</link>
    <description>${escapeXml(description)}</description>
    <lastBuildDate>${now}</lastBuildDate>
    <language>en</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}

export async function GET({ params, locals }) {
  const { username } = params;

  try {
    if (!locals.root) {
      return new Response("Service unavailable", {
        status: 503,
        headers: { "Content-Type": "text/plain" },
      });
    }

    // Load author by username
    const author = await Author.findByUsername(locals.root, username);
    if (!author) {
      return new Response("Not found", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
      });
    }

    // Load user's public notes
    const noteInstances = await Author.getPublicNotes(locals.root, author.raw.id, 100);
    // Note instances expose data via .raw — normalize to plain objects for the feed
    const notes = noteInstances.map((n) => n.raw ?? n);
    // Canonical to the author's own domain, not whatever host served this
    // request — e.g. a verified custom-domain author's feed items must
    // point to their domain even when fetched via standard.garden.
    const baseUrl = Author.getPublicBaseUrl(author.raw);
    const profileUrl = `${baseUrl}/@${username}`;
    const feedUrl = `${baseUrl}/feed/@${username}`;

    const rss = generateRss({
      title: `${username}'s Garden`,
      description: `Recent notes from ${username} on Standard Garden`,
      link: profileUrl,
      feedUrl,
      notes,
      username,
      baseUrl,
    });

    return new Response(rss, {
      status: 200,
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=600",
      },
    });
  } catch (e) {
    log.error("Feed generation failed:", e);
    return new Response("Error generating feed", {
      status: 500,
      headers: { "Content-Type": "text/plain" },
    });
  }
}
