/**
 * Vault Loader — Custom Astro Content Loader for Obsidian Vaults
 *
 * Pre-filters published notes and computes all derived data at load
 * time (slugs, wikilink targets, image index, excerpts) so route files
 * never need to re-derive them. Entries land in Astro's content store;
 * read them with `getCollection()` like any other collection.
 *
 * @example
 *   // content.config.ts
 *   import { vaultLoader } from "@stnd/loader-vault";
 *   const articles = defineCollection({
 *     loader: vaultLoader({ path: "./vault/Articles" }),
 *     schema: z.object({ ... }).passthrough(),
 *   });
 *
 *   // any route, including routes added with injectRoute()
 *   import { getCollection } from "astro:content";
 *   const entries = await getCollection("articles");
 *
 * History: until 0.3.0 this package also exported a `vault` singleton on
 * `globalThis.__vaultInstance`, because `getCollection()` returned [] under
 * `astro dev` for injected routes on Astro 6.x (README "Retired workarounds").
 * It stopped reproducing on Astro 7.3.6; the singleton was removed 2026-10-07
 * (introduced in 7f0ea3a4a). If the bug returns, `pnpm test:workarounds:live`
 * fails and that commit is the place to restore it from.
 */
import type { Loader } from "astro/loaders";
import { readFile, realpath } from "node:fs/promises";
import { glob } from "glob";
import path from "node:path";
import { parse as parseYAML } from "yaml";
import { createExcerpt } from "@stnd/utils/excerpt";
import crypto from "node:crypto";
import { slugify, parseWikilinks } from "@stnd/utils";
import Log from "@stnd/log";

// ─── Types ───────────────────────────────────────────────────────

export interface VaultLoaderOptions {
  /** Path to the Obsidian vault directory (relative to project root). */
  path: string;

  /**
   * If true, the `id` of each entry will just be its filename (e.g. `index.md`),
   * ignoring its directory structure within the vault.
   * Defaults to false.
   */
  flattenDirectories?: boolean;

  /**
   * Directories to skip inside the vault.
   * Defaults to [".obsidian", ".trash", ".agent"]
   */
  ignore?: string[];

  /** Glob pattern for markdown files. Defaults to "**\/*.md" */
  pattern?: string;

  /**
   * Declare that every file being a draft (`publish` not set) is a normal
   * state for this collection — a small folder of articles, say — so the
   * vault-empty fail-safe stays quiet. Leave it off for a site's main
   * collection: there, zero published notes means a broken parse.
   * Defaults to false.
   */
  allowEmpty?: boolean;
}

export interface VaultEntry {
  id: string;
  /** Display title — resolved once at load time (frontmatter title → filename). */
  title: string;
  /** Plain-text excerpt — first paragraph of body, trimmed to ~160 chars. */
  excerpt: string;
  slug: string;
  url: string;
  body: string;
  data: Record<string, any>;
  filepath: string;
  /** Rendered Press instance — set by the route after `press.parse()`. */
  press?: any;
}

// ─── Slug Resolution ─────────────────────────────────────────────
// Priority: permalink → slug → slugify(title) → slugify(filename)

export function resolveSlug(
  frontmatter: Record<string, any>,
  filepath: string,
): string {
  if (frontmatter.permalink)
    return frontmatter.permalink.replace(/^\/|\/$/g, "");
  if (frontmatter.slug) return frontmatter.slug.replace(/^\/|\/$/g, "");
  if (frontmatter.title) return slugify(frontmatter.title);
  return slugify(path.basename(filepath, path.extname(filepath)));
}

// ─── Frontmatter Parser ──────────────────────────────────────────

function parseFrontmatter(raw: string): {
  frontmatter: Record<string, any>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { frontmatter: {}, body: raw };
  try {
    const parsed = parseYAML(match[1], {
      uniqueKeys: false,
      logLevel: "error",
    });
    return {
      frontmatter: parsed && typeof parsed === "object" ? parsed : {},
      body: raw.slice(match[0].length).trimStart(),
    };
  } catch {
    return { frontmatter: {}, body: raw };
  }
}

// ─── Publish Gate ────────────────────────────────────────────────
// Repo-wide convention (decided 2026-08-06, see root README's project
// board / garden-publish-convention): `publish: true` publishes, and
// `publish: <date>` also publishes (the date additionally drives
// ordering downstream). Only `false`/absent/unparseable is excluded.

function isPublished(publish: unknown): boolean {
  if (publish === true) return true;
  if (typeof publish === "string" || publish instanceof Date) {
    return !isNaN(new Date(publish).getTime());
  }
  return false;
}

// ─── Content Digest ──────────────────────────────────────────────

function digest(content: string): string {
  return crypto.createHash("md5").update(content).digest("hex").slice(0, 12);
}

// ─── Excerpt ─────────────────────────────────────────────────────

// ─── Loader ──────────────────────────────────────────────────────

export function vaultLoader(options: VaultLoaderOptions): Loader {
  const ignoreDirs = options.ignore ?? [".obsidian", ".trash", ".agent"];
  const pattern = options.pattern ?? "**/*.md";
  const log = Log({ scope: "vault-loader" });

  return {
    name: "vault-loader",

    async load(context) {
      const { store } = context;
      const vaultPath = path.resolve(process.cwd(), options.path);
      const ignorePatterns = ignoreDirs.map((d) => `${d}/**`);

      // ── 1. Glob markdown files ───────────────────────────────

      const globbedFiles = await glob(pattern, {
        cwd: vaultPath,
        ignore: ignorePatterns,
        absolute: true,
        follow: true,
      });

      // `follow: true` is required (the vault path itself, or subfolders
      // within it, may be symlinked in) but a RECIPROCAL symlink — e.g. a
      // vault folder that links back to a directory containing the vault
      // itself — turns that into a cycle: the same real file gets globbed
      // repeatedly at increasing nesting depth. Dedupe by resolved real
      // path rather than by nominal path so every physical note loads once.
      const seenRealPaths = new Set<string>();
      const mdFiles: string[] = [];
      for (const filepath of globbedFiles) {
        let realPath: string;
        try {
          realPath = await realpath(filepath);
        } catch {
          realPath = filepath;
        }
        if (seenRealPaths.has(realPath)) continue;
        seenRealPaths.add(realPath);
        mdFiles.push(filepath);
      }

      if (globbedFiles.length !== mdFiles.length) {
        log.warn(
          `${globbedFiles.length - mdFiles.length} duplicate file(s) skipped ` +
            `(likely a symlink cycle within the vault — same real file reached via multiple paths).`,
        );
      }

      log.info(`Scanning ${mdFiles.length} files in vault...`);
      store.clear();

      // ── 2. Collect published entries + build validLinks ──────

      const validLinks = new Map<string, string>();
      const entries: VaultEntry[] = [];
      let published = 0;
      let skipped = 0;

      for (const filepath of mdFiles) {
        let raw: string;
        try {
          raw = await readFile(filepath, "utf-8");
        } catch {
          skipped++;
          continue;
        }

        const { frontmatter, body } = parseFrontmatter(raw);

        if (!isPublished(frontmatter.publish)) {
          skipped++;
          continue;
        }
        if (frontmatter.visibility === "private") {
          skipped++;
          continue;
        }

        const id = options.flattenDirectories
          ? path.basename(filepath)
          : path.relative(vaultPath, filepath);

        const slug = resolveSlug(frontmatter, filepath);
        const url = `/${slug}`;

        // Resolve display title and excerpt once
        const title =
          frontmatter.title || path.basename(filepath, path.extname(filepath));
        const excerpt = frontmatter.description || createExcerpt(body);

        // Inject computed fields so routes never need to re-derive
        frontmatter._slug = slug;
        frontmatter._url = url;
        frontmatter._filepath = filepath;

        store.set({ id, data: frontmatter, body, digest: digest(raw) });

        entries.push({
          id,
          title,
          excerpt,
          slug,
          url,
          body,
          data: frontmatter,
          filepath,
        });

        // ── validLinks for wikilink resolution ────────────────
        validLinks.set(slug, url);

        if (frontmatter.title) {
          validLinks.set(slugify(frontmatter.title), url);
          validLinks.set(frontmatter.title.toLowerCase(), url);
        }

        const filename = path.basename(filepath, ".md");
        validLinks.set(slugify(filename), url);
        validLinks.set(filename.toLowerCase(), url);

        // Also index by relative path (e.g. "platform/photographie")
        const relPath = path.relative(vaultPath, filepath).replace(/\.md$/, "");
        const slugifiedPath = relPath
          .split(path.sep)
          .map((s) => slugify(s))
          .join("/");
        if (slugifiedPath && slugifiedPath !== slug) {
          validLinks.set(slugifiedPath, url);
        }

        published++;
      }

      // ── 3. Build image index ─────────────────────────────────

      const imageFiles = await glob(
        "**/*.{png,jpg,jpeg,gif,webp,svg,avif,mp4,mov}",
        {
          cwd: vaultPath,
          ignore: [".obsidian/**", ".trash/**"],
          absolute: true,
          follow: true,
        },
      );

      const imageIndex = new Map<string, string>();
      for (const filepath of imageFiles) {
        const filename = decodeURIComponent(path.basename(filepath));
        if (!imageIndex.has(filename)) imageIndex.set(filename, filepath);
      }

      // FAIL-SAFE: Prevent silent failures (e.g. YAML parse errors) from wiping out the site
      if (published === 0 && skipped > 0 && !options.allowEmpty) {
        log.fatal(
          `CRITICAL FAILURE: Scanned ${skipped} files but 0 were published.\n` +
            `This usually indicates a fatal error parsing frontmatter (e.g., corrupted YAML parser).\n` +
            `See: https://stnd.build/manual/diagnostic/vault-empty\n` +
            `Aborting build to prevent deploying an empty site.`,
        );
        process.exit(1);
      }

      // Broken link detector — note wikilinks only. parseWikilinks excludes
      // image embeds `![[image.jpg]]`, whose targets are files (resolved by
      // Press), never notes in validLinks.
      let brokenLinks = [];
      for (const entry of entries) {
        for (const { target } of parseWikilinks(entry.body)) {
          if (
            !validLinks.has(slugify(target)) &&
            !validLinks.has(target.toLowerCase())
          ) {
            brokenLinks.push({ file: entry.filepath, link: target });
          }
        }
      }

      if (brokenLinks.length > 0) {
        // A garden naturally links to notes not yet published — warn, don't
        // abort. (Strict-fail and a rendered status page are future options.)
        let warnMsg = `${brokenLinks.length} broken note link(s) — targets resolve to no published note:\n`;
        brokenLinks
          .slice(0, 5)
          .forEach((b) => (warnMsg += `  - ${b.file} -> [[${b.link}]]\n`));
        if (brokenLinks.length > 5)
          warnMsg += `  ... and ${brokenLinks.length - 5} more.\n`;
        warnMsg += `See: https://stnd.build/manual/diagnostic/broken-link`;
        log.warn(warnMsg);
      }

      log.info(
        `Ready — ${published} published, ${skipped} skipped, ${imageIndex.size} images`,
      );
    },
  };
}
