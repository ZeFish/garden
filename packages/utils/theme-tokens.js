/**
 * Canonical theme token definitions — single source of truth.
 *
 * All three consumers (stnd.gd Note model, portfolio static build,
 * Obsidian plugin) import from here so that token lists stay in sync.
 *
 * Design principle: FM key === CSS property name minus the `--` prefix.
 */

// ── Raw tokens (value used as-is) ──────────────────────────────────
// Each entry: [frontmatterKey, sanitizerType]
// sanitizerType is used by stnd.gd for security; ignored by trusted contexts.

/** @type {Array<[string, "color" | "number" | "value"]>} */
export const TOKEN_MAP_RAW = [
  // Tier 1 — Color seeds
  ["accent", "color"],
  ["foreground", "color"],
  ["background", "color"],
  // Tier 1 — Light mode
  ["color-light-background", "color"],
  ["color-light-foreground", "color"],
  ["color-light-accent", "color"],
  ["color-light-red", "color"],
  ["color-light-orange", "color"],
  ["color-light-yellow", "color"],
  ["color-light-green", "color"],
  ["color-light-cyan", "color"],
  ["color-light-blue", "color"],
  ["color-light-purple", "color"],
  ["color-light-magenta", "color"],
  ["color-light-pink", "color"],
  ["color-light-brown", "color"],
  ["color-light-bold", "color"],
  ["color-light-italic", "color"],
  // Tier 1 — Dark mode
  ["color-dark-background", "color"],
  ["color-dark-foreground", "color"],
  ["color-dark-accent", "color"],
  ["color-dark-red", "color"],
  ["color-dark-orange", "color"],
  ["color-dark-yellow", "color"],
  ["color-dark-green", "color"],
  ["color-dark-cyan", "color"],
  ["color-dark-blue", "color"],
  ["color-dark-purple", "color"],
  ["color-dark-magenta", "color"],
  ["color-dark-pink", "color"],
  ["color-dark-brown", "color"],
  ["color-dark-bold", "color"],
  ["color-dark-italic", "color"],
  // Tier 2 — Typography weights & metrics
  ["font-header-weight", "value"],
  ["font-header-letter-spacing", "number"],
  ["font-header-line-height", "number"],
  ["font-header-style", "value"],
  ["font-header-feature", "value"],
  ["font-header-variation", "value"],
  ["font-weight", "value"],
  ["font-weight-bold", "value"],
  ["font-feature", "value"],
  ["font-variation", "value"],
  ["font-monospace-feature", "value"],
  ["font-monospace-variation", "value"],
  ["font-interface-feature", "value"],
  ["font-interface-variation", "value"],
  ["ratio", "number"],
  ["optical-ratio", "number"],
  ["density", "number"],
  ["radius", "value"],
  ["reading-width", "value"],
  ["page-padding", "value"],
  // Tier 3 — Fine color control
  ["color-header", "color"],
  ["color-bold", "color"],
  ["color-italic", "color"],
  ["color-accent", "color"],
  // Tier 3 — Layout
  ["body-max-width", "value"],
  ["line-width", "number"],
  // Vertical rhythm
  ["margin", "number"],
  ["margin-block", "number"],
];

// ── Quoted tokens (font families, wrapped in quotes in output) ─────

/** @type {string[]} */
export const TOKEN_MAP_QUOTED = [
  "font-header",
  "font-text",
  "font-interface",
  "font-monospace",
];

// ── Derived sets (for quick lookups) ───────────────────────────────

/** All canonical raw token names */
export const RAW_TOKEN_NAMES = TOKEN_MAP_RAW.map(([key]) => key);

/** All canonical token names (raw + quoted) */
export const ALL_TOKEN_NAMES = [...RAW_TOKEN_NAMES, ...TOKEN_MAP_QUOTED];

/** Set of all known canonical tokens (for the Obsidian plugin's KNOWN_TOKENS) */
export const KNOWN_TOKENS_SET = new Set(ALL_TOKEN_NAMES);

/** Map from raw token name → sanitizer type */
export const RAW_SANITIZER_MAP = new Map(TOKEN_MAP_RAW);

/** Set of quoted (font-family) token names */
export const QUOTED_TOKEN_SET = new Set(TOKEN_MAP_QUOTED);

// ── Frontmatter → CSS custom properties ────────────────────────────

/**
 * Convert a frontmatter object into a CSS inline style string of
 * custom properties (e.g. `--accent: #b45309; --font-text: "Inter"`).
 *
 * Only keys that match known token names are emitted. Null / empty
 * values are skipped. Quoted tokens (font families) are wrapped in
 * double quotes; raw tokens are passed through as-is.
 *
 * @param {Record<string, unknown>} frontmatter
 * @returns {string | undefined} The inline style string, or undefined if no tokens matched.
 *
 * @example
 *   import { buildTokenStyle } from "@stnd/utils/theme-tokens";
 *   const style = buildTokenStyle(entry.data);
 *   // → "--accent: #b45309; --font-text: \"Inter\""
 */
export function buildTokenStyle(frontmatter) {
  if (!frontmatter || typeof frontmatter !== "object") return undefined;

  const parts = [];
  const seen = new Set();

  const emit = (key, val) => {
    if (seen.has(key)) return;
    if (val == null || val === "") return;

    if (QUOTED_TOKEN_SET.has(key)) {
      const clean = String(val).replace(/^["']|["']$/g, "");
      parts.push(`--${key}: "${clean}"`);
    } else {
      parts.push(`--${key}: ${val}`);
    }
    seen.add(key);
  };

  for (const [key] of TOKEN_MAP_RAW) {
    emit(key, frontmatter[key]);
  }

  for (const key of TOKEN_MAP_QUOTED) {
    emit(key, frontmatter[key]);
  }

  return parts.length > 0 ? parts.join("; ") : undefined;
}

// ── Grouped tokens (for UI dropdowns / token pickers) ────────────

/** @type {Array<{title: string, keys: string[], defaults?: Record<string, string>}>} */
export const TOKEN_GROUPS = [
  {
    title: "Color Seeds",
    keys: ["foreground", "background", "accent"],
    defaults: {
      foreground: '"#1c1917"',
      background: '"#faf7f2"',
      accent: '"#b45309"',
    },
  },
  {
    title: "Colors — Light",
    keys: [
      "color-light-foreground",
      "color-light-background",
      "color-light-accent",
      "color-light-red",
      "color-light-orange",
      "color-light-yellow",
      "color-light-green",
      "color-light-cyan",
      "color-light-blue",
      "color-light-purple",
      "color-light-magenta",
      "color-light-pink",
      "color-light-brown",
      "color-light-bold",
      "color-light-italic",
    ],
  },
  {
    title: "Colors — Dark",
    keys: [
      "color-dark-foreground",
      "color-dark-background",
      "color-dark-accent",
      "color-dark-red",
      "color-dark-orange",
      "color-dark-yellow",
      "color-dark-green",
      "color-dark-cyan",
      "color-dark-blue",
      "color-dark-purple",
      "color-dark-magenta",
      "color-dark-pink",
      "color-dark-brown",
      "color-dark-bold",
      "color-dark-italic",
    ],
  },
  {
    title: "Colors — Semantic",
    keys: ["color-accent", "color-header", "color-bold", "color-italic"],
  },
  {
    title: "Typography — Fonts",
    keys: ["font-header", "font-text", "font-monospace", "font-interface"],
    defaults: {
      "font-header": '"Inter"',
      "font-text": '"Inter"',
      "font-monospace": '"IBM Plex Mono"',
      "font-interface": '"Inter"',
    },
  },
  {
    title: "Typography — Metrics",
    keys: [
      "ratio",
      "optical-ratio",
      "density",
      "reading-width",
      "line-width",
      "radius",
      "page-padding",
      "font-weight",
      "font-weight-bold",
      "font-header-weight",
      "font-header-letter-spacing",
      "font-header-line-height",
      "font-header-style",
    ],
    defaults: {
      "ratio": "1.414",
      "optical-ratio": "1.414",
      "density": "1.5",
      "reading-width": "42rem",
      "line-width": "65ch",
      "font-weight": "400",
      "font-weight-bold": "600",
      "font-header-weight": "700",
    },
  },
  {
    title: "Typography — Advanced",
    keys: [
      "font-feature",
      "font-variation",
      "font-header-feature",
      "font-header-variation",
      "font-monospace-feature",
      "font-monospace-variation",
      "font-interface-feature",
      "font-interface-variation",
    ],
  },
  {
    title: "Vertical Rhythm",
    keys: ["margin", "margin-block"],
    defaults: { margin: "1rlh", "margin-block": "2" },
  },
];
