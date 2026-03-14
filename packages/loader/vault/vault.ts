/**
 * Vault Loader — Custom Astro Content Loader for Obsidian Vaults
 *
 * A thin, fast loader that only feeds published notes into Astro's
 * content store. Instead of loading all ~1800 .md files and letting
 * the schema filter them, this loader:
 *
 *   1. Globs all .md files in the vault
 *   2. Reads each file and extracts frontmatter with a fast regex
 *   3. Only yields entries where `publish: true`
 *   4. Skips .obsidian/, .trash/, .agent/ directories
 *
 * The result is a genuine Astro content collection — you query it
 * with getCollection("vault"), get typed entry.data and entry.body,
 * the whole standard API. The only difference is how entries are
 * discovered: we pre-filter by frontmatter before Astro ever sees them.
 *
 * @example
 *   // src/content.config.ts
 *   import { defineCollection } from "astro:content";
 *   import { vaultLoader } from "@modules/core/lib/vault-loader";
 *
 *   const vault = defineCollection({
 *     loader: vaultLoader({ path: "./vault" }),
 *     schema: z.object({ ... }).passthrough(),
 *   });
 */
import type { Loader } from "astro/loaders";
import { readFile } from "node:fs/promises";
import { glob } from "glob";
import path from "node:path";
import { parse as parseYAML } from "yaml";
import crypto from "node:crypto";

// ─── Types ───────────────────────────────────────────────────────

export interface VaultLoaderOptions {
  /** Path to the Obsidian vault directory (relative to project root). */
  path: string;

  /**
   * Directories to skip inside the vault.
   * Defaults to [".obsidian", ".trash", ".agent"]
   */
  ignore?: string[];

  /**
   * Glob pattern for markdown files.
   * Defaults to "** /*.md" (without the space — dodging comment syntax)
   */
  pattern?: string;
}

// ─── Frontmatter Parser ──────────────────────────────────────────
// Regex + YAML parse, with a try/catch for malformed frontmatter.
// Same approach as the old Vite vault plugin — never crashes on bad YAML.

function parseFrontmatter(raw: string): {
  frontmatter: Record<string, any>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { frontmatter: {}, body: raw };
  try {
    const parsed = parseYAML(match[1], { uniqueKeys: false });
    return {
      frontmatter: parsed && typeof parsed === "object" ? parsed : {},
      body: raw.slice(match[0].length).trimStart(),
    };
  } catch {
    // Malformed YAML — skip gracefully instead of crashing the build
    return { frontmatter: {}, body: raw };
  }
}

// ─── Content Digest ──────────────────────────────────────────────
// A short hash of the file content. Astro uses this to skip
// re-processing unchanged files between builds.

function digest(content: string): string {
  return crypto.createHash("md5").update(content).digest("hex").slice(0, 12);
}

// ─── Loader ──────────────────────────────────────────────────────

export function vaultLoader(options: VaultLoaderOptions): Loader {
  const ignoreDirs = options.ignore ?? [".obsidian", ".trash", ".agent"];
  const pattern = options.pattern ?? "**/*.md";

  return {
    name: "vault-loader",

    async load(context) {
      const { store, logger } = context;

      // Resolve vault path relative to project root
      const vaultPath = path.resolve(process.cwd(), options.path);

      // Glob all markdown files, excluding ignored directories
      const ignorePatterns = ignoreDirs.map((d) => `${d}/**`);

      const mdFiles = await glob(pattern, {
        cwd: vaultPath,
        ignore: ignorePatterns,
        absolute: true,
        follow: true, // follow symlinks (common in Obsidian vaults)
      });

      logger.info(`Scanning ${mdFiles.length} files in vault...`);

      store.clear();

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

        // ── Gate: only published notes enter the collection ──────
        if (frontmatter.publish !== true) {
          skipped++;
          continue;
        }

        // Skip private notes entirely
        if (frontmatter.visibility === "private") {
          skipped++;
          continue;
        }

        // ── Build the entry ID ──────────────────────────────────
        // Use the relative path from the vault root as the ID.
        // This matches what Astro's glob loader does for entry.id.
        const id = path.relative(vaultPath, filepath);

        // ── Push into the content store ─────────────────────────
        // data = frontmatter (validated by schema in content.config.ts)
        // body = markdown without frontmatter (what Press renders)
        store.set({
          id,
          data: frontmatter,
          body,
          digest: digest(raw),
        });

        published++;
      }

      logger.info(
        `Ready — ${published} published, ${skipped} skipped (${mdFiles.length} total)`,
      );
    },
  };
}
