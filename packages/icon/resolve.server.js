import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";

// Mapping of prefixes to their package entry points for dynamic import
const ICON_PACKAGES = {
  ph: "@iconify-json/ph/icons.json",
  lucide: "@iconify-json/lucide/icons.json",
  mdi: "@iconify-json/mdi/icons.json",
  bx: "@iconify-json/bx/icons.json",
  iconoir: "@iconify-json/iconoir/icons.json",
};

/** @type {Map<string, string | null>} */
const cache = new Map();

/** @type {Map<string, object | false>} */
const setCache = new Map();

/**
 * Resolve an Iconify icon to an inline SVG string at build time.
 *
 * Resolution order:
 *   1. In-memory cache (instant)
 *   2. Installed `@iconify-json/{prefix}` package (offline, fast)
 *   3. Iconify API fetch (any icon set, no install needed)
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

  let svg = await fromPackage(prefix, name, width, height);
  if (!svg) svg = await fromApi(prefix, name, width, height);

  cache.set(cacheKey, svg);
  return svg;
}

// ── Installed package resolver ──────────────────────────────────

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

  const packagePath = ICON_PACKAGES[prefix];
  if (packagePath) {
    try {
      // Dynamic import allows Vite to separate these massive JSONs into chunks
      // OR prune them if not hit during specific path rendering.
      const mod = await import(/* @vite-ignore */ packagePath, { with: { type: "json" } });
      const iconSet = mod.default || mod;
      if (iconSet && iconSet.icons) {
        setCache.set(prefix, iconSet);
        return iconSet;
      }
    } catch (e) {
      console.warn(`[Icon] Failed to dynamically load icon set: ${prefix}`, e.message);
    }
  }

  setCache.set(prefix, false);
  return null;
}

// ── Iconify API fallback ────────────────────────────────────────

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

// ── SVG builder ─────────────────────────────────────────────────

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
