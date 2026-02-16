import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";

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

/**
 * Try loading icon data from an installed `@iconify-json/{prefix}` package.
 * Uses dynamic import() for compatibility with Node.js, Cloudflare Workers,
 * and any other runtime that supports ESM.
 *
 * @param {string} prefix  Icon set prefix (e.g. "ph", "lucide", "mdi")
 * @param {string} name    Icon name within the set
 * @param {string} width
 * @param {string} height
 * @returns {Promise<string | null>}
 */
async function fromPackage(prefix, name, width, height) {
  const iconSet = await loadIconSet(prefix);
  if (!iconSet) return null;

  const data = getIconData(iconSet, name);
  if (!data) return null;

  return buildSvg(data, width, height);
}

/**
 * Load an icon set from the installed `@iconify-json/{prefix}` package.
 * Result is cached so each set is loaded at most once per build.
 *
 * Uses dynamic import() which works in Node.js, Cloudflare Workers,
 * and Vite SSR without requiring `node:module` or `createRequire`.
 *
 * @param {string} prefix
 * @returns {Promise<object | null>}
 */
async function loadIconSet(prefix) {
  if (setCache.has(prefix)) {
    const cached = setCache.get(prefix);
    return cached === false ? null : cached;
  }

  // Each @iconify-json package ships a lookup function that returns
  // the full icon set data. This is the recommended import path and
  // avoids JSON assertion issues across runtimes.
  try {
    const mod = await import(/* @vite-ignore */ `@iconify-json/${prefix}`);
    if (typeof mod.icons === "function") {
      const iconSet = mod.icons();
      setCache.set(prefix, iconSet);
      return iconSet;
    }
    // Some versions export the data directly
    if (mod.default && typeof mod.default === "object" && mod.default.icons) {
      setCache.set(prefix, mod.default);
      return mod.default;
    }
    // Try the icons property as a plain object
    if (
      mod.icons &&
      typeof mod.icons === "object" &&
      !Array.isArray(mod.icons)
    ) {
      setCache.set(prefix, mod.icons);
      return mod.icons;
    }
  } catch {
    // Package not installed — fall through
  }

  // Fallback: try importing the JSON file directly.
  // Wrapped in its own try/catch because some bundlers cannot
  // resolve the deep path even when the package exists.
  try {
    const mod = await import(
      /* @vite-ignore */ `@iconify-json/${prefix}/icons.json`
    );
    const iconSet = mod.default || mod;
    if (iconSet && iconSet.icons) {
      setCache.set(prefix, iconSet);
      return iconSet;
    }
  } catch {
    // Package not installed or JSON import unsupported
  }

  // Mark as unavailable so we don't retry
  setCache.set(prefix, false);
  return null;
}

// ── Iconify API fallback ────────────────────────────────────────

/**
 * Fetch an icon from the public Iconify API.
 * Works for any of the 150+ icon sets — no install required.
 * Only runs at build time (Astro SSR/SSG), never shipped to the client.
 *
 * @param {string} prefix
 * @param {string} name
 * @param {string} width
 * @param {string} height
 * @returns {Promise<string | null>}
 */
async function fromApi(prefix, name, width, height) {
  try {
    const url = `https://api.iconify.design/${prefix}/${name}.svg?width=${encodeURIComponent(width)}&height=${encodeURIComponent(height)}`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const svg = await res.text();
    // Quick sanity check — the API returns SVG markup
    if (!svg.startsWith("<svg")) return null;
    return svg;
  } catch {
    return null;
  }
}

// ── SVG builder ─────────────────────────────────────────────────

/**
 * Convert parsed icon data into a complete SVG string.
 *
 * @param {object} data  Icon data from `getIconData()`
 * @param {string} width
 * @param {string} height
 * @returns {string}
 */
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
