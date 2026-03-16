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
  ["color-light-pink", "color"],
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
  ["color-dark-pink", "color"],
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
  ["optical-ratio", "number"],
  ["font-density", "number"],
  // Tier 3 — Fine color control
  ["color-header", "color"],
  ["color-bold", "color"],
  ["color-italic", "color"],
  ["color-accent", "color"],
  // Tier 3 — Layout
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
