/**
 * Vault Loader — Custom Astro Content Loader for Obsidian Vaults
 *
 * Pre-filters published notes and computes all derived data at load
 * time so route files never need to re-derive slugs or indexes.
 *
 * ## Usage (routes)
 *
 *   import { vault } from "@stnd/loader-vault";
 *
 *   const entries = vault.entries;
 *   const { validLinks, imageIndex } = vault.meta;
 *   const entry = vault.getEntry("my-slug");
 *
 * The `vault` singleton is the only API. Import it and use
 * `vault.entries`, `vault.meta`, `vault.getEntry(slug)`, etc.
 *
 * ## Architecture
 *
 * The `Vault` class owns entries and meta indexes. A single instance
 * lives on `globalThis.__vaultInstance` so it survives Vite's SSR
 * code-splitting boundaries and is available to injected routes in
 * both dev and build modes.
 *
 * The loader calls `vault.init(...)` once after scanning the vault.
 * Routes can safely access `vault.entries` / `vault.meta` — if the
 * loader hasn't run yet, the properties return safe empty defaults
 * and a warning is logged.
 *
 * ⚠️  HISTORICAL LIMITATION — getCollection() was empty in dev mode
 *     (NOT reproducible on Astro 7.3.6 + @astrojs/cloudflare 14.3.4,
 *      re-tested 2026-10-07; the singleton stays as the supported API)
 * ─────────────────────────────────────────────────────────────────
 * Astro's getCollection("vault") returns [] in dev mode when using
 * a custom loader with routes injected via injectRoute(). The data
 * IS stored correctly, but the astro:data-layer-content virtual
 * module fails to resolve in Vite's SSR context for injected routes.
 *
 * Observed on Astro 6.0.8 / Vite 7.x. The re-test in tests/workarounds/
 * (`pnpm test:workarounds:live`) watches for it coming back.
 * Full documentation:
 *   https://stnd.build/manual/system/api-reference-vault-loader
 * ─────────────────────────────────────────────────────────────────
 *
 * @example
 *   // content.config.ts
 *   import { vaultLoader } from "@stnd/loader-vault";
 *   const vault = defineCollection({
 *     loader: vaultLoader({ path: "./vault" }),
 *     schema: z.object({ ... }).passthrough(),
 *   });
 *
 *   // [...slug].astro
 *   import { vault } from "@stnd/loader-vault";
 *
 *   const entries  = vault.entries;
 *   const meta     = vault.meta;
 *   const entry    = vault.getEntry("my-slug");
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
}

export interface VaultMeta {
  validLinks: Map<string, string>;
  imageIndex: Map<string, string>;
  vaultPath: string;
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

// ─── Vault Class ─────────────────────────────────────────────────

declare global {
  var __vaultInstance: Vault | undefined;
}

const _log = Log({ scope: "vault" });

/**
 * The Vault — single instance that owns all published entries and
 * computed indexes for an Obsidian vault.
 *
 * Initialized by the loader at content-sync time.
 * Consumed by routes via the exported `vault` singleton.
 */
export class Vault {
  // ── Internal state ───────────────────────────────────────────

  private _entries: VaultEntry[] = [];
  private _meta: VaultMeta | null = null;
  private _loaded = false;

  // A promise that resolves once init() has been called. Useful if
  // a route somehow evaluates before the loader finishes (edge case
  // in dev hot-reload). Most routes won't need this.
  private _readyResolve!: () => void;
  private _ready: Promise<void>;

  constructor() {
    this._ready = new Promise<void>((resolve) => {
      this._readyResolve = resolve;
    });
  }

  // ── Initialization (called by the loader) ────────────────────

  /**
   * Populate the vault with scanned entries and computed indexes.
   * Called once by `vaultLoader` after scanning the vault directory.
   */
  init(entries: VaultEntry[], meta: VaultMeta): void {
    this._entries = entries;
    this._meta = meta;
    this._loaded = true;

    // Resolve any pending ensureLoaded() callers
    this._readyResolve();
  }

  // ── Public API ───────────────────────────────────────────────

  /** Whether the vault has been initialized by the loader. */
  get loaded(): boolean {
    return this._loaded;
  }

  /** All published vault entries. */
  get entries(): VaultEntry[] {
    if (!this._loaded) {
      _log.warn(
        "vault.entries accessed before loader ran. " +
          "Ensure vaultLoader is configured in content.config.ts.",
      );
    }
    return this._entries;
  }

  /** Vault indexes: validLinks, imageIndex, vaultPath. */
  get meta(): VaultMeta {
    if (!this._meta) {
      throw new Error(
        "Vault not loaded yet — is vaultLoader configured in content.config.ts?",
      );
    }
    return this._meta;
  }

  /**
   * Convenience: find an entry by slug.
   * Returns undefined if not found.
   */
  getEntry(slug: string): VaultEntry | undefined {
    return this._entries.find((e) => e.slug === slug);
  }

  /**
   * Convenience: find an entry by id.
   * Returns undefined if not found.
   */
  getEntryById(id: string): VaultEntry | undefined {
    return this._entries.find((e) => e.id === id);
  }

  /**
   * Wait until the vault is loaded. Returns the vault instance.
   *
   * Useful in edge cases where a route might evaluate before the
   * loader finishes (rare — mostly during dev hot-reload).
   *
   * @param timeoutMs - Maximum wait time (default: 5000ms). Set to 0 for no timeout.
   */
  async ensureLoaded(timeoutMs = 5000): Promise<this> {
    if (this._loaded) return this;

    if (timeoutMs <= 0) {
      await this._ready;
      return this;
    }

    await Promise.race([
      this._ready,
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                `Vault not ready after ${timeoutMs}ms — is vaultLoader configured?`,
              ),
            ),
          timeoutMs,
        ),
      ),
    ]);

    return this;
  }

  /** Number of published entries. */
  get size(): number {
    return this._entries.length;
  }

  // ── Queries ────────────────────────────────────────────────

  /**
   * Find all entries that link back to the given entry via wikilinks.
   * Checks for `[[slug]]`, `[[slug|`, `[[title]]`, and `[[title|` patterns.
   *
   * @param entry - The entry to find backlinks for.
   * @returns Array of `{ title, url }` for each linking entry.
   */
  backlinksFor(entry: VaultEntry): Array<{ title: string; url: string }> {
    if (entry.data.show_backlinks === false) return [];

    const backlinks: Array<{ title: string; url: string }> = [];
    const entryTitle = entry.data.title || "";
    // Match a wikilink whose target is this entry's slug or title (the shared
    // parser also drops image embeds and handles `|alias` forms).
    const targets = new Set(
      [entry.slug, entryTitle]
        .filter(Boolean)
        .map((t) => String(t).toLowerCase()),
    );

    for (const p of this._entries) {
      if (p.slug === entry.slug) continue;
      const has = parseWikilinks(p.body || "").some((l) =>
        targets.has(l.target.toLowerCase()),
      );
      if (has) {
        backlinks.push({ title: p.title, url: p.url });
      }
    }

    return backlinks;
  }

  /**
   * Most recently created public entries.
   *
   * @param n - Number of entries to return (default: 5).
   */
  recent(n = 5): Array<{ title: string; url: string }> {
    return this._entries
      .filter((p) => p.data.visibility === "public" && p.data.created)
      .sort(
        (a, b) =>
          new Date(b.data.created).getTime() -
          new Date(a.data.created).getTime(),
      )
      .slice(0, n)
      .map((p) => ({ title: p.title, url: p.url }));
  }

  /**
   * Most recently modified public entries.
   *
   * @param n - Number of entries to return (default: 5).
   */
  recentlyModified(n = 5): Array<{ title: string; url: string }> {
    return this._entries
      .filter((p) => p.data.visibility === "public" && p.data.modified)
      .sort(
        (a, b) =>
          new Date(b.data.modified).getTime() -
          new Date(a.data.modified).getTime(),
      )
      .slice(0, n)
      .map((p) => ({ title: p.title, url: p.url }));
  }

  // Image resolution lives in @stnd/press (config.press.images), not here.
  // The vault loader's job is content — loading notes, wikilinks, indexes.
  // Apps that serve loose vault image files declare `from`/`to` in their
  // press config; Press copies + rewrites them at render time.
}

// ─── Singleton ───────────────────────────────────────────────────
// Reuse any existing instance on globalThis (survives Vite HMR and
// SSR code-splitting boundaries). Create a fresh one otherwise.

export const vault: Vault =
  globalThis.__vaultInstance ?? (globalThis.__vaultInstance = new Vault());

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

      // ── 4. Initialize the vault singleton ────────────────────

      const meta: VaultMeta = { validLinks, imageIndex, vaultPath };
      vault.init(entries, meta);

      // FAIL-SAFE: Prevent silent failures (e.g. YAML parse errors) from wiping out the site
      if (published === 0 && skipped > 0) {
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
      // Was a warning on every load while the Astro 6/7 dev-mode bug below was
      // live. Not reproducible on Astro 7.3.6 (README "Active Workarounds" #1,
      // re-tested 2026-10-07), so it no longer deserves a line in every build.
      // Kept at debug level for anyone still on an affected Astro.
      log.debug(
        `getCollection("vault") may return [] in \`astro dev\` on affected Astro versions ` +
          `(injected routes only). Use \`import { vault } from "@stnd/loader-vault"\` there. ` +
          `Details: https://stnd.build/manual/system/api-reference-vault-loader`,
      );
    },
  };
}
