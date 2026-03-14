/**
 * Vault — first-class Obsidian vault support for @stnd/core
 *
 * Walks the vault FLAT — folder structure is completely ignored.
 * Only frontmatter decides what gets published and where.
 *
 * Frontmatter contract:
 *   publish: true          → include in build (required)
 *   visibility: public     → public page (default)
 *   visibility: private    → skip
 *   visibility: unlisted   → build but not in index
 *   permalink: /now/       → canonical URL (takes priority)
 *   slug: my-slug          → fallback URL
 *   title: My Title        → used to slugify if no slug/permalink
 *
 * The vault tree is private filing. The frontmatter is the public address.
 */

import { readFile } from "node:fs/promises";
import { glob } from "glob";
import path from "node:path";
import { parse as parseYAML } from "yaml";
import Log from "@stnd/log";
import { slugify } from "@stnd/utils";

// ─── Frontmatter Parser ──────────────────────────────────────────

export function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { frontmatter: {}, body: raw };
  try {
    return {
      frontmatter: parseYAML(match[1]) || {},
      body: raw.slice(match[0].length).trimStart(),
    };
  } catch {
    return { frontmatter: {}, body: raw };
  }
}

// ─── Slug Resolution ─────────────────────────────────────────────
// Priority: permalink → slug → slugify(title) → slugify(filename)

export function resolveSlug(frontmatter, filepath) {
  // permalink wins — strip leading/trailing slashes for consistency
  if (frontmatter.permalink) {
    return frontmatter.permalink.replace(/^\/|\/$/g, "");
  }

  if (frontmatter.slug) {
    return frontmatter.slug.replace(/^\/|\/$/g, "");
  }

  if (frontmatter.title) {
    return slugify(frontmatter.title);
  }

  // Last resort: filename without extension
  const filename = path.basename(filepath, path.extname(filepath));
  return slugify(filename);
}

// ─── Vault Index ─────────────────────────────────────────────────

/**
 * Walk the entire vault flat and build four indexes:
 *
 * pages      → Map<slug, VaultPage>  — all publishable pages
 * validLinks → Map<slug, url>        — for Press wikilink resolution
 * imageIndex → Map<filename, path>   — for Press image resolution
 * titleIndex → Map<title, slug>      — for wikilink resolution by title
 *
 * @param {string} vaultPath — absolute path to the Obsidian vault directory
 */
export async function buildVaultIndex(vaultPath) {
  const pages = new Map();
  const validLinks = new Map();
  const imageIndex = new Map();
  const titleIndex = new Map();

  // ── Markdown files ───────────────────────────────────────────
  const mdFiles = await glob("**/*.md", {
    cwd: vaultPath,
    ignore: [".obsidian/**", ".trash/**", ".agent/**"],
    absolute: true,
    follow: true,
  });

  for (const filepath of mdFiles) {
    const raw = await readFile(filepath, "utf-8");
    const { frontmatter } = parseFrontmatter(raw);

    // Must be explicitly published
    if (frontmatter.publish !== true) continue;

    // Skip private
    const visibility = frontmatter.visibility || "public";
    if (visibility === "private") continue;

    const slug = resolveSlug(frontmatter, filepath);
    const url = `/${slug}`;

    const page = {
      filepath,
      slug,
      url,
      visibility,
      frontmatter,
      raw,
    };

    pages.set(slug, page);
    validLinks.set(slug, url);

    // Also index by title for wikilink resolution
    // [[About - Now]] should resolve even if permalink is /now/
    if (frontmatter.title) {
      titleIndex.set(slugify(frontmatter.title), slug);
      // Also store the raw title for exact match
      titleIndex.set(frontmatter.title.toLowerCase(), slug);
    }

    // Index by filename (without extension) for wikilinks like [[About - Now]]
    const filename = path.basename(filepath, ".md");
    titleIndex.set(slugify(filename), slug);
    titleIndex.set(filename.toLowerCase(), slug);
  }

  // Resolve validLinks by title too
  // So [[About - Now]] → /now/ works
  for (const [titleKey, slug] of titleIndex) {
    if (!validLinks.has(titleKey)) {
      const page = pages.get(slug);
      if (page) validLinks.set(titleKey, page.url);
    }
  }

  // ── Image files ──────────────────────────────────────────────
  const imageFiles = await glob(
    "**/*.{png,jpg,jpeg,gif,webp,svg,avif,mp4,mov}",
    {
      cwd: vaultPath,
      ignore: [".obsidian/**", ".trash/**"],
      absolute: true,
      follow: true,
    },
  );

  for (const filepath of imageFiles) {
    const filename = path.basename(filepath);
    // First one wins — Obsidian flat resolution behavior
    if (!imageIndex.has(filename)) {
      imageIndex.set(filename, filepath);
    }
  }

  return { pages, validLinks, imageIndex };
}
