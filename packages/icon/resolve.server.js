import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs/promises";
import * as fsSync from "fs";
import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";

import { embeddedIcons } from "./embedded.js";

let __filename = "";
let __dirname = "";
try {
  __filename = fileURLToPath(import.meta.url);
  __dirname = path.dirname(__filename);
} catch (e) {
  // import.meta.url might be undefined in some SSR environments (e.g., Cloudflare Workers)
}

function resolveLocalIconsDirs() {
  const dirs = [];
  const candidates = [];
  if (__dirname) {
    candidates.push(path.join(__dirname, "icons"));
  }
  if (typeof process !== "undefined" && process.cwd) {
    const cwd = process.cwd();
    candidates.push(
      path.join(cwd, "node_modules/@stnd/icon/icons"),
      path.join(cwd, "packages/icon/icons"),
      path.join(cwd, "../../packages/icon/icons"),
      path.join(cwd, "../packages/icon/icons"),
    );
  }
  let curr = __dirname || (typeof process !== "undefined" && process.cwd ? process.cwd() : "");
  for (let i = 0; i < 6 && curr; i++) {
    candidates.push(
      path.join(curr, "packages/icon/icons"),
      path.join(curr, "node_modules/@stnd/icon/icons"),
      path.join(curr, "icons"),
    );
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  for (const c of candidates) {
    try {
      if (fsSync.existsSync(c) && !dirs.includes(c)) {
        dirs.push(c);
      }
    } catch {}
  }
  return dirs.length > 0 ? dirs : ["icons"];
}

const LOCAL_ICONS_DIRS = resolveLocalIconsDirs();

/** Icons that resolved. A failure is never kept here (see `misses`). @type {Map<string, string>} */
const cache = new Map();

/**
 * Icons that did not resolve, with the time they may be tried again. A failed lookup (the Iconify
 * API timing out, a network blip) used to be cached as "no icon" for the whole life of the server
 * instance, so one hiccup left an icon missing until the next restart. Now it is retried after a
 * short pause, so a transient failure heals itself.
 * @type {Map<string, number>}
 */
const misses = new Map();
const RETRY_AFTER_MS = 30_000;

/**
 * Add icons to the in-memory set, for a runtime without a filesystem (Cloudflare Workers): an app
 * embeds the icons it renders so none is fetched from the Iconify API during a request.
 * @param {Record<string, string>} icons  `prefix:name` → SVG markup
 */
export function embedIcons(icons) {
  Object.assign(embeddedIcons, icons);
}

/**
 * All icon identifiers resolved during this build / server session.
 * Consumed by integration.js at astro:build:done to copy only used SVGs.
 * @type {Set<string>}
 */
export const usedIcons = new Set();

/**
 * Resolve an Iconify icon to an inline SVG string at build time.
 *
 * Resolution order:
 *   1. In-memory cache (instant)
 *   2. Embedded custom SVGs (offline in-memory, Cloudflare Workers SSR safe)
 *   3. Local SVG file in packages/icon/icons/{prefix}/{name}.svg (offline, curated library)
 *   4. Iconify API fetch (any icon set, last resort)
 *
 * @param {string} iconName  Fully qualified icon name, e.g. "ph:house"
 * @param {{ width?: string, height?: string }} [attrs]
 * @returns {Promise<string | null>} SVG markup or null
 */
export async function resolveIcon(iconName, attrs = {}) {
  const { width = "1.2em", height = "1.2em" } = attrs;
  const cacheKey = `${iconName}:${width}:${height}`;

  if (cache.has(cacheKey)) return cache.get(cacheKey);
  if ((misses.get(cacheKey) ?? 0) > Date.now()) return null;

  const colonIndex = iconName.indexOf(":");
  if (colonIndex === -1) {
    misses.set(cacheKey, Date.now() + RETRY_AFTER_MS);
    return null;
  }

  const prefix = iconName.substring(0, colonIndex);
  const name = iconName.substring(colonIndex + 1);

  // Track every icon resolved — used by integration.js to copy only needed SVGs
  usedIcons.add(iconName);

  // 1. In-memory embedded icons (works in Cloudflare Workers SSR where fs.readFile throws)
  if (embeddedIcons[iconName]) {
    const svg = applyDimensions(embeddedIcons[iconName], width, height);
    cache.set(cacheKey, svg);
    return svg;
  }

  // 2. Local SVG file on disk (Node.js dev & SSG build)
  let svg = await fromLocalFile(prefix, name, width, height);
  if (!svg) svg = await fromApi(prefix, name, width, height);

  if (svg) {
    cache.set(cacheKey, svg);
    misses.delete(cacheKey);
  } else {
    misses.set(cacheKey, Date.now() + RETRY_AFTER_MS);
  }
  return svg;
}

// ── SVG Dimension & ViewBox Normalizer ───────────────────────────────────────

function applyDimensions(rawSvg, width, height) {
  let svg = rawSvg;

  // Ensure SVG scales properly by injecting a viewBox if missing (case-insensitive)
  if (!/viewBox=/i.test(svg)) {
    const widthMatch = svg.match(
      /<svg[^>]*\swidth\s*=\s*["']?([^"'\s>]+)["']?/i,
    );
    const heightMatch = svg.match(
      /<svg[^>]*\sheight\s*=\s*["']?([^"'\s>]+)["']?/i,
    );
    if (widthMatch && heightMatch) {
      const w = parseFloat(widthMatch[1]);
      const h = parseFloat(heightMatch[1]);
      if (!isNaN(w) && !isNaN(h)) {
        svg = svg.replace(/<svg\b/i, (m) => `${m} viewBox="0 0 ${w} ${h}"`);
      }
    }
  }

  // Apply requested dimensions to the <svg> element
  svg = svg.replace(/<svg([^>]*)>/i, (_, attrs) => {
    let updated = attrs
      .replace(/\s*width\s*=\s*["']?[^"'\s>]+["']?/i, "")
      .replace(/\s*height\s*=\s*["']?[^"'\s>]+["']?/i, "");

    updated = updated.replace(/\s+/g, " ").trim();
    return `<svg${updated ? " " + updated : ""} width="${width}" height="${height}">`;
  });
  return svg;
}

// ── Local SVG file resolver ──────────────────────────────────────────────────

async function fromLocalFile(prefix, name, width, height) {
  for (const baseDir of LOCAL_ICONS_DIRS) {
    const filePath = path.join(baseDir, prefix, `${name}.svg`);
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return applyDimensions(raw, width, height);
    } catch {}
  }
  return null;
}

// ── Iconify API fallback ─────────────────────────────────────────────────────

async function fromApi(prefix, name, width, height) {
  try {
    const url = `https://api.iconify.design/${prefix}/${name}.svg?width=${encodeURIComponent(width)}&height=${encodeURIComponent(height)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;

    const svg = await res.text();
    if (!svg.startsWith("<svg")) return null;
    return svg;
  } catch {
    return null;
  }
}

// ── SVG builder ──────────────────────────────────────────────────────────────

function buildSvg(data, width, height) {
  const rendered = iconToSVG(data, {});
  const attributes = {
    ...rendered.attributes,
    width,
    height,
    role: "img",
    "aria-hidden": "true",
  };
  return iconToHTML(replaceIDs(rendered.body), attributes);
}
