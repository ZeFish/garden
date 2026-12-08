import { oklchToRgb, hslToRgb, toHex, mix } from "./color.js";

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;
const HEX3_RE = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/;

const COLOR_ALIASES = { magenta: ["purple", "pink"] };

/**
 * Normalize a 3-digit or 6-digit hex color string to `#rrggbb`.
 * Returns `null` if the input is not a valid hex color.
 * @param {string} hex
 * @returns {string | null}
 */
export function normalizeHex(hex) {
  if (HEX6_RE.test(hex)) return hex;
  const m = hex.match(HEX3_RE);
  return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}` : null;
}

/**
 * Look up a semantic color token by name and scheme (`light` | `dark`),
 * falling back to scheme-independent tokens, light-side defaults, and aliases.
 * @param {Record<string, unknown>} tokens
 * @param {string} name
 * @param {string} scheme
 * @returns {unknown}
 */
export function lookupThemeColor(tokens, name, scheme) {
  const direct =
    tokens[`color-${scheme}-${name}`] ??
    tokens[`color-${name}`] ??
    tokens[`color-light-${name}`];
  if (direct) return direct;
  for (const alias of COLOR_ALIASES[name] ?? []) {
    const v = lookupThemeColor(tokens, alias, scheme);
    if (v) return v;
  }
  return undefined;
}

/**
 * Resolve `color-mix(in <space>, A [P%], B [P%])` recursively to `#rrggbb`.
 * @param {string} value
 * @param {Record<string, unknown>} tokens
 * @param {string} scheme
 * @returns {string | null}
 */
function resolveColorMix(value, tokens, scheme) {
  const inner = value.match(/^color-mix\(\s*(.*)\s*\)$/s)?.[1];
  if (!inner) return null;
  const parts = inner.split(",").map((s) => s.trim());
  if (parts.length !== 3) return null;

  /** @param {string} raw */
  const parseComponent = (raw) => {
    const m = raw.match(/^(.*?)(?:\s+([\d.]+)%)?$/);
    return {
      expr: m?.[1]?.trim() ?? raw,
      pct: m?.[2] !== undefined ? Number(m[2]) : null,
    };
  };
  const c1 = parseComponent(parts[1]);
  const c2 = parseComponent(parts[2]);
  let w1 = c1.pct;
  let w2 = c2.pct;
  if (w1 == null && w2 == null) {
    w1 = 50;
    w2 = 50;
  } else if (w1 == null) {
    w1 = 100 - /** @type {number} */ (w2);
  } else if (w2 == null) {
    w2 = 100 - w1;
  }

  const hex1 = resolveThemeColor(c1.expr, tokens, scheme);
  const hex2 = resolveThemeColor(c2.expr, tokens, scheme);
  if (!hex1 || !hex2) return null;
  return mix(hex1, hex2, w2 / (w1 + w2));
}

/**
 * Resolve a CSS theme color token value (`var(--...)`, `color-mix(...)`,
 * `oklch(...)`, `hsl(...)`, `#rgb`, `#rrggbb`, `white`, `black`) to `#rrggbb`.
 * @param {unknown} value
 * @param {Record<string, unknown>} tokens
 * @param {string} scheme
 * @returns {string | null}
 */
export function resolveThemeColor(value, tokens, scheme) {
  if (typeof value !== "string" || !value) return null;
  const trimmed = value.trim();

  if (trimmed.startsWith("var(--")) {
    const varName = trimmed.match(/var\(--(.*?)\)/)?.[1];
    if (!varName) return null;
    let resolved = tokens[varName];
    if (!resolved && varName.startsWith("color-")) {
      resolved = lookupThemeColor(tokens, varName.replace("color-", ""), scheme);
    }
    return resolveThemeColor(resolved, tokens, scheme);
  }

  if (trimmed.startsWith("color-mix(")) {
    return resolveColorMix(trimmed, tokens, scheme);
  }

  if (trimmed.startsWith("oklch(")) {
    const raw = trimmed
      .match(/oklch\(\s*(.*?)\s*\)/)?.[1]
      ?.split(/\s+/)
      .filter(Boolean);
    if (raw?.length !== 3) return null;
    const L = raw[0].endsWith("%") ? parseFloat(raw[0]) / 100 : Number(raw[0]);
    const C = Number(raw[1]);
    const H = Number(raw[2]);
    if ([L, C, H].some(Number.isNaN)) return null;
    return toHex(oklchToRgb(L, C, H));
  }

  if (trimmed.startsWith("hsl(")) {
    const parts = trimmed
      .match(/hsl\((.*?)\)/)?.[1]
      ?.split(",")
      .map((s) => parseFloat(s));
    if (parts?.length === 3) return toHex(hslToRgb(parts[0], parts[1], parts[2]));
    return null;
  }

  const unquoted = trimmed.replace(/"/g, "").trim();
  if (unquoted.toLowerCase() === "white") return "#ffffff";
  if (unquoted.toLowerCase() === "black") return "#000000";
  return normalizeHex(unquoted);
}
