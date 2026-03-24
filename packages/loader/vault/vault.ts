/**
 * Vault Loader — Custom Astro Content Loader for Obsidian Vaults
 *
 * Pre-filters published notes and computes all derived data at load
 * time so route files never need to re-derive slugs or indexes.
 *
 * Stores in each entry.data:
 *   _slug     — canonical URL segment (e.g. "explorer")
 *   _url      — absolute path (e.g. "/explorer")
 *   _filepath — absolute path to the source .md file
 *
 * Builds two shared indexes (accessible via getVaultMeta()):
 *   validLinks — Map<string, string> for Press wikilink resolution
 *   imageIndex — Map<string, string> for Press image resolution
 *
 * ⚠️  KNOWN LIMITATION — getCollection() is empty in dev mode
 * ─────────────────────────────────────────────────────────────────
 * Astro's getCollection("vault") returns [] in dev mode when using
 * a custom loader with routes injected via injectRoute(). The data
 * IS stored correctly, but the astro:data-layer-content virtual
 * module fails to resolve in Vite's SSR context for injected routes.
 *
 * WORKAROUND: This loader stores entries on globalThis so routes
 * can read them via getVaultEntries() and getVaultMeta() instead
 * of getCollection(). Do NOT use getCollection() in route files.
 *
 * Observed on Astro 6.0.2 / Vite 7.x. May be fixed upstream.
 * Full documentation:
 *   https://stnd.build/manual/04-api-reference/03-vault-loader
 * ─────────────────────────────────────────────────────────────────
 *
 * @example
 *   // content.config.ts
 *   import { vaultLoader } from "@stnd/loader/vault";
 *   const vault = defineCollection({
 *     loader: vaultLoader({ path: "./vault" }),
 *     schema: z.object({ ... }).passthrough(),
 *   });
 *
 *   // [...slug].astro — use getVaultEntries(), NOT getCollection()
 *   import { getVaultMeta, getVaultEntries } from "@stnd/loader/vault";
 *   const entries = getVaultEntries();
 *   const { validLinks, imageIndex, vaultPath } = getVaultMeta();
 */
import type { Loader } from "astro/loaders";
import { readFile } from "node:fs/promises";
import { glob } from "glob";
import path from "node:path";
import { parse as parseYAML } from "yaml";
import crypto from "node:crypto";
import { slugify } from "@stnd/utils";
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
}

export interface VaultMeta {
  validLinks: Map<string, string>;
  imageIndex: Map<string, string>;
  vaultPath: string;
}

// ─── Published Entry ─────────────────────────────────────────────

export interface VaultEntry {
  id: string;
  slug: string;
  url: string;
  body: string;
  data: Record<string, any>;
  filepath: string;
}

// ─── Shared state (globalThis survives Vite code-splitting) ──────

declare global {
  var __vaultMeta: VaultMeta | undefined;
  var __vaultEntries: VaultEntry[] | undefined;
}

/**
 * Access the vault indexes built during content loading.
 *
 * Use this instead of getCollection("vault") — see known limitation:
 * https://stnd.build/manual/04-api-reference/03-vault-loader
 */
export function getVaultMeta(): VaultMeta {
  if (!globalThis.__vaultMeta)
    throw new Error("Vault not loaded yet — is vaultLoader configured?");
  return globalThis.__vaultMeta;
}

/**
 * Access all published vault entries — works in both build and dev.
 *
 * ⚠️  Use this instead of getCollection("vault") in route files.
 * getCollection() returns [] in dev mode due to a virtual module
 * resolution issue with custom loaders + injected routes.
 *
 * Full details: https://stnd.build/manual/04-api-reference/03-vault-loader
 */
export function getVaultEntries(): VaultEntry[] {
  if (globalThis.__vaultEntries === undefined) {
    console.warn(
      `[@stnd/loader/vault] getVaultEntries() called before vault loaded.\n` +
        `If you're seeing this in dev mode, ensure vaultLoader is configured in content.config.ts.\n` +
        `Do NOT use getCollection("vault") — it returns [] in dev with custom loaders.\n` +
        `See: https://stnd.build/manual/04-api-reference/03-vault-loader`,
    );
  }
  return globalThis.__vaultEntries ?? [];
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
    const parsed = parseYAML(match[1], { uniqueKeys: false, logLevel: "error" });
    return {
      frontmatter: parsed && typeof parsed === "object" ? parsed : {},
      body: raw.slice(match[0].length).trimStart(),
    };
  } catch {
    return { frontmatter: {}, body: raw };
  }
}

// ─── Content Digest ──────────────────────────────────────────────

function digest(content: string): string {
  return crypto.createHash("md5").update(content).digest("hex").slice(0, 12);
}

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

      const mdFiles = await glob(pattern, {
        cwd: vaultPath,
        ignore: ignorePatterns,
        absolute: true,
        follow: true,
      });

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

        if (frontmatter.publish !== true) {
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

        // Inject computed fields so routes never need to re-derive
        frontmatter._slug = slug;
        frontmatter._url = url;
        frontmatter._filepath = filepath;

        store.set({ id, data: frontmatter, body, digest: digest(raw) });

        // Also store in globalThis for route access (bypasses getCollection)
        entries.push({ id, slug, url, body, data: frontmatter, filepath });

        // ── validLinks for wikilink resolution ────────────────
        validLinks.set(slug, url);

        if (frontmatter.title) {
          validLinks.set(slugify(frontmatter.title), url);
          validLinks.set(frontmatter.title.toLowerCase(), url);
        }

        const filename = path.basename(filepath, ".md");
        validLinks.set(slugify(filename), url);
        validLinks.set(filename.toLowerCase(), url);

        // Also index by relative path (e.g., "platform/photographie" for Platform/Photographie.md)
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
        // Vault paths might have url-encoded parts when written via markdown
        const filename = decodeURIComponent(path.basename(filepath));
        if (!imageIndex.has(filename)) imageIndex.set(filename, filepath);
      }

      // ── 4. Store shared meta for route consumption ───────────

      globalThis.__vaultMeta = { validLinks, imageIndex, vaultPath };
      globalThis.__vaultEntries = entries;

      log.info(
        `Ready — ${published} published, ${skipped} skipped, ${imageIndex.size} images`,
      );
      log.warn(
        `⚠ getCollection("vault") returns [] in dev mode (Astro 6 limitation with custom loaders + injected routes). ` +
          `Use getVaultEntries() / getVaultMeta() instead. ` +
          `Details: https://stnd.build/manual/04-api-reference/03-vault-loader`,
      );
    },
  };
}
