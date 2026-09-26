import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs/promises";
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
const LOCAL_ICONS_DIR = __dirname ? path.join(__dirname, "icons") : "icons";

/** @type {Map<string, string | null>} */
const cache = new Map();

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

  const colonIndex = iconName.indexOf(":");
  if (colonIndex === -1) {
    cache.set(cacheKey, null);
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

  cache.set(cacheKey, svg);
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
  const filePath = path.join(LOCAL_ICONS_DIR, prefix, `${name}.svg`);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return applyDimensions(raw, width, height);
  } catch {
    return null;
  }
}

// ── Iconify API fallback ─────────────────────────────────────────────────────

async function fromApi(prefix, name, width, height) {
  try {
    const url = `https://api.iconify.design/${prefix}/${name}.svg?width=${encodeURIComponent(width)}&height=${encodeURIComponent(height)}`;
    const res = await fetch(url);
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
