/**
 * @stnd/press — Local-assets image resolver (Layer A · "local-assets")
 *
 * Rewrites <img> src attributes that reference a local file (matched by
 * basename) to a served path under `to`, and copies the source file into
 * both `public/` and `dist/` so it's available in dev and build.
 *
 * This is the build-time counterpart to passthrough: it exists because some
 * apps (e.g. a file-vault site) reference images that are loose files on disk
 * rather than already-served URLs.
 *
 * Node-only (uses node:fs). press.js imports this DYNAMICALLY, and only when
 * `config.press.images.from` and `to` are both set — so it is never loaded at
 * the edge (passthrough apps never enter that branch).
 */
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { transformImages } from "@stnd/dom";

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif|mp4|mov)$/i;

// basename → absolute path, cached per source dir (scan runs once per build).
const indexCache = new Map();

async function buildIndex(absFrom) {
  if (indexCache.has(absFrom)) return indexCache.get(absFrom);

  const index = new Map();
  const walk = async (dir) => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return; // unreadable dir → skip
    }
    for (const e of entries) {
      if (e.name === ".obsidian" || e.name === ".trash") continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        await walk(full);
      } else if (IMAGE_EXT.test(e.name)) {
        const key = decodeURIComponent(e.name);
        if (!index.has(key)) index.set(key, full); // first match wins
      }
    }
  };
  await walk(absFrom);

  indexCache.set(absFrom, index);
  return index;
}

/**
 * Sanitize a filename for the filesystem: spaces and special chars → "_",
 * extension preserved. Card/cover helpers in apps must mirror this.
 */
export function safeName(filename) {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  return base.replace(/[^\w\-]/g, "_") + ext;
}

/**
 * Resolve local-file images in an HTML string.
 * @param {string} html  - Rendered HTML (post-parse)
 * @param {string} from  - Source dir to scan (relative to cwd or absolute)
 * @param {string} to    - Served base path, e.g. "/assets/vault"
 * @returns {Promise<string>} HTML with local <img> srcs rewritten
 */
export async function resolveLocalAssets(html, from, to) {
  const absFrom = path.resolve(process.cwd(), from);
  const index = await buildIndex(absFrom);
  const publicDir = path.resolve(process.cwd(), "public");
  const distDir = path.resolve(process.cwd(), "dist");
  const toBase = to.replace(/\/+$/, ""); // no trailing slash
  const copies = [];

  const out = transformImages(html, (src) => {
    // Already a final URL (absolute or root-relative) → leave untouched.
    if (/^https?:\/\//.test(src) || src.startsWith("//") || src.startsWith("/"))
      return src;

    const filename = decodeURIComponent(path.basename(src));
    const file = index.get(filename);
    if (!file) return src; // not a known local asset → passthrough

    const safe = safeName(filename);
    for (const baseDir of [publicDir, distDir]) {
      const dest = path.join(baseDir, toBase.replace(/^\//, ""), safe);
      if (!existsSync(dest)) {
        copies.push(
          mkdir(path.dirname(dest), { recursive: true }).then(() =>
            copyFile(file, dest),
          ),
        );
      }
    }
    return `${toBase}/${safe}`;
  });

  await Promise.all(copies);
  return out;
}
