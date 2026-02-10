import config from "virtual:stnd/config";

/**
 * RSS 2.0 Feed Route
 *
 * Generates a standards-compliant RSS feed from site configuration.
 * Content items are provided via the `rss.items` config array.
 *
 * Config shape (via standard() options):
 *   rss: {
 *     enabled: true,
 *     title: "My Site",           // falls back to config.title
 *     description: "...",         // falls back to config.description
 *     language: "en",             // falls back to config.language
 *     copyright: "© 2025 ...",    // optional
 *     managingEditor: "...",      // optional
 *     webMaster: "...",           // optional
 *     ttl: 60,                    // optional, minutes
 *     categories: [],             // optional, channel-level categories
 *     items: [                    // required for feed content
 *       {
 *         title: "Post Title",
 *         link: "/blog/post-slug",
 *         description: "Summary text",
 *         pubDate: "2025-01-15",
 *         author: "name@example.com (Name)",
 *         categories: ["tag1", "tag2"],
 *         guid: "/blog/post-slug",  // falls back to link
 *       }
 *     ]
 *   }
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
    : "https://example.com";

  const title = rss.title || config.title || "Untitled Site";
  const description = rss.description || config.description || "";
  const language = rss.language || config.language || "en";
  const copyright = rss.copyright || "";
  const managingEditor = rss.managingEditor || "";
  const webMaster = rss.webMaster || "";
  const ttl = rss.ttl || 60;
  const categories = rss.categories || [];
  const items = rss.items || [];

  const feedUrl = new URL("/rss.xml", site).href;
  const lastBuildDate = formatRfc822Date(new Date());

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
  xmlns:atom="http://www.w3.org/2005/Atom"
  xmlns:content="http://purl.org/rss/1.0/modules/content/"
  xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(site)}</link>
    <description>${escapeXml(description)}</description>
    <language>${escapeXml(language)}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
    <generator>Standard Garden</generator>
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

  for (const item of items) {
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
