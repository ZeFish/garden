import type Root from "../Root";
import Author from "../Author";
import { slugify, isNanoId } from "@stnd/utils";

export interface WikiLinkToken {
  slug: string;
  username?: string;
  isCrossGardener: boolean;
  isAnonymous: boolean;
  isNanoId: boolean;
  display: string;
  raw?: string;
}

export const WIKI_LINK_REGEX = /\[\[(.*?)\]\]/g;
export const MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;

export function normalizeTargetSlug(target: string): string {
  if (!target) return "";
  let normalized = target.trim();
  try {
    normalized = decodeURIComponent(normalized);
  } catch (e) {}
  normalized = normalized.replace(/\.mdx?$/i, "");
  normalized = normalized.replace(/\.html?$/i, "");
  normalized = normalized.replace(/^\.\.\//g, "");
  normalized = normalized.replace(/^\.\//g, "");
  normalized = normalized.replace(/^\/+|\/+$/g, "");
  if (!normalized) return "";

  const segments = normalized.split("/").map((segment) => slugify(segment));
  return segments.filter(Boolean).join("/");
}

export function parseWikiLinkToken(token: string) {
  let target = token;
  let display = token;

  if (token && token.includes("|")) {
    // Wiki syntax is [[target|display]] — target BEFORE the pipe, display
    // AFTER. This was reversed, so piped links resolved the wrong slug (the
    // display text) and rendered as broken even when the target note existed.
    const pipeIndex = token.indexOf("|");
    target = token.slice(0, pipeIndex).trim();
    display = token.slice(pipeIndex + 1).trim();
  }

  let username;
  let isAnonymousLink = false;
  let isNanoIdLink = false;
  let slug = target.trim();

  if (slug.startsWith("@")) {
    const parts = slug.split("/");
    if (parts.length > 1) {
      const possibleGardenername = parts[0].substring(1).trim();
      const possibleSlug = parts.slice(1).join("/").trim();
      if (possibleGardenername && possibleSlug) {
        username = possibleGardenername;
        slug = possibleSlug;
      }
    }
  } else if (slug.startsWith("a/") || slug.startsWith("/a/")) {
    isAnonymousLink = true;
    slug = slug.replace(/^\/a\//, "").replace(/^a\//, "");
  } else if (isNanoId(slug)) {
    isNanoIdLink = true;
  }

  return {
    slug: isNanoIdLink ? slug : normalizeTargetSlug(slug),
    username,
    isCrossGardener: Boolean(username),
    isAnonymous: isAnonymousLink,
    isNanoId: isNanoIdLink,
    display: display.trim(),
  };
}

export function extractWikiLinks(content: string): WikiLinkToken[] {
  if (!content) return [];
  WIKI_LINK_REGEX.lastIndex = 0;
  const links: WikiLinkToken[] = [];
  let match;

  while ((match = WIKI_LINK_REGEX.exec(content)) !== null) {
    const token = match[1];
    const parsed = parseWikiLinkToken(token);
    links.push({
      raw: match[0],
      ...parsed,
    });
  }

  return links;
}

export function extractMarkdownLinks(content: string) {
  if (!content) return [];
  MARKDOWN_LINK_REGEX.lastIndex = 0;
  const links: Array<{ text: string; url: string }> = [];
  let match;
  while ((match = MARKDOWN_LINK_REGEX.exec(content)) !== null) {
    const text = match[1];
    const url = match[2].trim();
    if (/^(https?:|mailto:|tel:|#)/i.test(url)) continue;
    links.push({ text, url });
  }
  return links;
}

export function getLinks(content: string) {
  if (!content) return [];
  const allLinks: any[] = [];

  const wikiLinkTokens = extractWikiLinks(content);
  wikiLinkTokens.forEach((link) => {
    allLinks.push({
      targetSlug: link.slug,
      targetOwner: link.username || null,
      isAnonymous: link.isAnonymous || false,
      isNanoId: link.isNanoId || false,
      display: link.display,
      type: "wiki",
    });
  });

  const markdownLinks = extractMarkdownLinks(content);
  markdownLinks.forEach((link) => {
    let targetOwner = null;
    let isAnonymousLink = false;
    let isNanoIdLink = false;
    let targetSlug = link.url.trim();

    if (targetSlug.startsWith("@")) {
      const parts = targetSlug.split("/");
      if (parts.length > 1) {
        targetOwner = parts[0].substring(1);
        targetSlug = parts.slice(1).join("/");
      } else return;
    } else if (targetSlug.startsWith("a/") || targetSlug.startsWith("/a/")) {
      isAnonymousLink = true;
      targetSlug = targetSlug.replace(/^\/a\//, "").replace(/^a\//, "");
    } else if (isNanoId(targetSlug)) {
      isNanoIdLink = true;
    }

    const normalized = isNanoIdLink ? targetSlug : normalizeTargetSlug(targetSlug);
    if (!normalized) return;

    allLinks.push({
      targetSlug: normalized,
      targetOwner,
      isAnonymous: isAnonymousLink,
      isNanoId: isNanoIdLink,
      display: link.text,
      type: "markdown",
    });
  });

  return allLinks;
}

export async function resolveLinks(
  root: Root,
  links: string[],
  ownerId: string | null,
): Promise<{ validLinks: Map<string, string>; privateLinks: Set<string> }> {
  const { db } = root;
  if (!links || links.length === 0) return { validLinks: new Map(), privateLinks: new Set() };

  const validLinks = new Map<string, string>();
  const privateLinks = new Set<string>();
  const slugCandidates = new Set<string>();
  for (const l of links) {
    const trimmed = String(l || "").trim();
    const crossMatch = trimmed.match(/^@([^/]+)\/(.+)$/);
    if (crossMatch) {
      const bare = normalizeTargetSlug(crossMatch[2]);
      if (bare) slugCandidates.add(bare);
    } else {
      const bare = normalizeTargetSlug(trimmed);
      if (bare) slugCandidates.add(bare);
    }
  }
  const uniqueSlugs = [...slugCandidates];

  if (uniqueSlugs.length === 0) return { validLinks, privateLinks };

  try {
    const placeholders = uniqueSlugs.map(() => "?").join(",");
    // Query without visibility restrictions to detect if a private target note exists
    const query = `
      SELECT n.nano_id, n.slug, n.owner_id, n.visibility, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE n.slug IN (${placeholders})
    `;

    const { results } = await db
      .prepare(query)
      .bind(...uniqueSlugs)
      .all();

    if (results && results.length > 0) {
      for (const row of results) {
        const r = row as any;
        const isAnonymous = !r.owner_id || r.owner_id === Author.ANONYMOUS_ID;
        const targetUsername = r.username ? String(r.username).toLowerCase() : null;

        // Check if the current viewer is the owner of the note/garden
        const viewerId = root.user?.raw?.id;
        const isOwner = viewerId && viewerId === ownerId;
        const isPrivate = r.visibility === "private";

        if (isPrivate && !isOwner) {
          // Target exists but is private to the visitor -> mark as privateLink
          privateLinks.add(r.slug);
          if (targetUsername) {
            privateLinks.add(`${targetUsername}/${r.slug}`);
            privateLinks.add(`@${targetUsername}/${r.slug}`);
          }
        } else {
          // Accessible (public, unlisted, or owned private note)
          let resolvedUrl: string;
          if (isAnonymous) {
            resolvedUrl = `/a/${r.nano_id}`;
          } else if (root.garden?.isPersonal && r.owner_id === root.garden.owner?.raw.id) {
            // Same-page, same-domain wikilink within the viewer's own
            // garden — relative is correct and simplest.
            resolvedUrl = `/${r.slug}`;
          } else {
            // Cross-author wikilink embedded in note content — canonical
            // to the TARGET author's own domain, not the current page's.
            resolvedUrl = Author.getNoteUrl(r, r.slug, {
              isPersonal: Author.isNotePersonalToOwnDomain(r),
            });
          }

          if (targetUsername) {
            validLinks.set(`${targetUsername}/${r.slug}`, resolvedUrl);
            validLinks.set(`@${targetUsername}/${r.slug}`, resolvedUrl);
          }
          // Prefer the current garden owner's note for bare [[slug]] lookups
          if (!validLinks.has(r.slug) || r.owner_id === ownerId) {
            validLinks.set(r.slug, resolvedUrl);
          }
        }
      }
    }
  } catch (err) {
    console.error("Failed to resolve links:", err);
  }

  return { validLinks, privateLinks };
}
