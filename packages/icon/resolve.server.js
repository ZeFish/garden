import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs/promises";
import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_ICONS_DIR = path.join(__dirname, "icons");

// Mapping of prefixes to their package entry points for dynamic import
const ICON_PACKAGES = {
  ph: "@iconify-json/ph/icons.json",
  bx: "@iconify-json/bx/icons.json",
};

/** @type {Map<string, string | null>} */
const cache = new Map();

/** @type {Map<string, object | false>} */
const setCache = new Map();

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
 *   2. Local SVG file in packages/icon/icons/{prefix}/{name}.svg (offline, curated library)
 *   3. Installed `@iconify-json/{prefix}` package (offline, fallback)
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

  let svg = await fromLocalFile(prefix, name, width, height);
  if (!svg) svg = await fromPackage(prefix, name, width, height);
  if (!svg) svg = await fromApi(prefix, name, width, height);

  cache.set(cacheKey, svg);
  return svg;
}

// ── Local SVG file resolver ──────────────────────────────────────────────────

async function fromLocalFile(prefix, name, width, height) {
  const filePath = path.join(LOCAL_ICONS_DIR, prefix, `${name}.svg`);
  try {
    let svg = await fs.readFile(filePath, "utf8");
    // Apply requested dimensions to the <svg> element
    svg = svg.replace(
      /^<svg([^>]*)>/,
      (_, attrs) => {
        // Replace or add width/height attributes
        let updated = attrs
          .replace(/\s*width="[^"]*"/, "")
          .replace(/\s*height="[^"]*"/, "");
        return `<svg${updated} width="${width}" height="${height}">`;
      }
    );
    return svg;
  } catch {
    return null;
  }
}

// ── Installed package resolver ───────────────────────────────────────────────

async function fromPackage(prefix, name, width, height) {
  const iconSet = await loadIconSet(prefix);
  if (!iconSet) return null;

  const data = getIconData(iconSet, name);
  if (!data) return null;

  return buildSvg(data, width, height);
}

async function loadIconSet(prefix) {
  if (setCache.has(prefix)) {
    const cached = setCache.get(prefix);
    return cached === false ? null : cached;
  }

  if (ICON_PACKAGES[prefix]) {
    try {
      let mod;
      switch (prefix) {
        case "ph":
          mod = await import("@iconify-json/ph/icons.json", {
            with: { type: "json" },
          });
          break;
        case "bx":
          mod = await import("@iconify-json/bx/icons.json", {
            with: { type: "json" },
          });
          break;
      }
      if (mod) {
        const iconSet = mod.default || mod;
        if (iconSet && iconSet.icons) {
          setCache.set(prefix, iconSet);
          return iconSet;
        }
      }
    } catch (e) {
      console.warn(`[Icon] Failed to dynamically load icon set: ${prefix}`, e.message || e);
    }
  }

  setCache.set(prefix, false);
  return null;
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
