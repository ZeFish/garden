import config from "virtual:stnd/config";
// @ts-ignore
import { runHook } from "virtual:stnd/hooks";

/**
 * RSS 2.0 Feed Route
 *
 * Generates a standards-compliant RSS feed.
 * Aggregates items from:
 * 1. Static config (config.rss.items)
 * 2. Dynamic hook (stnd:rss:register)
 */

function escapeXml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatRfc822Date(input) {
  if (!input) return null;
  const date = input instanceof Date ? input : new Date(input);
  if (isNaN(date.getTime())) return null;
  return date.toUTCString();
}

export async function GET(context) {
  const rss = config.rss || {};
  if (rss.enabled === false) {
    return new Response(null, { status: 404 });
  }

  const site = context.site
    ? context.site.toString().replace(/\/$/, "")
    : config.url?.replace(/\/$/, "") || "https://example.com";

  // 1. Collect Items
  // --- Static items from config
  const staticItems = rss.items || [];

  // --- Dynamic items via Hook
  let dynamicItems = [];
  try {
    const hookResults = await runHook("stnd:rss:register");
    dynamicItems = hookResults.flat().filter(Boolean);
  } catch (e) {
    console.error("[RSS] Hook stnd:rss:register failed:", e);
  }

  // 2. Merge, Sort and Limit
  const allItems = [...staticItems, ...dynamicItems]
    .map((item) => ({
      ...item,
      parsedDate: item.pubDate ? new Date(item.pubDate) : new Date(0),
    }))
    .sort((a, b) => b.parsedDate.getTime() - a.parsedDate.getTime())
    .slice(0, rss.limit || 50);

  const title = rss.title || config.title || "Untitled Site";
  const description = rss.description || config.description || "";
  const language = rss.language || config.language || "fr";
  const copyright = rss.copyright || "";
  const managingEditor = rss.managingEditor || "";
  const webMaster = rss.webMaster || "";
  const ttl = rss.ttl || 60;
  const categories = rss.categories || [];

  const feedUrl = new URL("/rss.xml", site).href;
  const lastBuildDate = formatRfc822Date(new Date());

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:media="http://search.yahoo.com/mrss/"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(site)}</link>
    <description>${escapeXml(description)}</description>
    <language>${escapeXml(language)}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
    <generator>Standard Garden OS</generator>
    <ttl>${ttl}</ttl>
`;

  if (copyright) {
    xml += `    <copyright>${escapeXml(copyright)}</copyright>\n`;
  }
  if (managingEditor) {
    xml += `    <managingEditor>${escapeXml(managingEditor)}</managingEditor>\n`;
  }
  if (webMaster) {
    xml += `    <webMaster>${escapeXml(webMaster)}</webMaster>\n`;
  }
  for (const cat of categories) {
    xml += `    <category>${escapeXml(cat)}</category>\n`;
  }

  for (const item of allItems) {
    const itemLink = item.link
      ? item.link.startsWith("http")
        ? item.link
        : new URL(item.link, site).href
      : "";
    const itemGuid = item.guid
      ? item.guid.startsWith("http")
        ? item.guid
        : new URL(item.guid, site).href
      : itemLink;
    const pubDate = formatRfc822Date(item.pubDate);
    const itemCategories = item.categories || item.tags || [];

    xml += `    <item>
      <title>${escapeXml(item.title || "Untitled")}</title>
      <link>${escapeXml(itemLink)}</link>
      <guid isPermaLink="true">${escapeXml(itemGuid)}</guid>
`;
    if (item.description) {
      xml += `      <description>${escapeXml(item.description)}</description>\n`;
    }
    if (item.content) {
      xml += `      <content:encoded><![CDATA[${item.content}]]></content:encoded>\n`;
    }
    if (pubDate) {
      xml += `      <pubDate>${pubDate}</pubDate>\n`;
    }
    if (item.author) {
      xml += `      <dc:creator>${escapeXml(item.author)}</dc:creator>\n`;
    }

    // Support for Images (Media RSS & Enclosure)
    if (item.image) {
      const imgUrl = item.image.startsWith("http")
        ? item.image
        : new URL(item.image, site).href;
      xml += `      <enclosure url="${escapeXml(imgUrl)}" length="0" type="image/jpeg" />\n`;
      xml += `      <media:content url="${escapeXml(imgUrl)}" medium="image" />\n`;
    }

    for (const cat of itemCategories) {
      xml += `      <category>${escapeXml(cat)}</category>\n`;
    }

    xml += `    </item>\n`;
  }

  xml += `  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
