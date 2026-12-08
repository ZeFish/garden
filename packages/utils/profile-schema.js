/**
 * Canonical profile-note schema — single source of truth.
 *
 * The profile note is the author's ROOT note (`@user`, designated by
 * `permalink: "/"`). It is a normal note with three roles:
 *   1. frontmatter → GARDEN-WIDE DEFAULTS (the shared theme tokens + the few
 *      profile-only keys below). Any note overrides a default per-key.
 *   2. body        → the account page (`@user`).
 *   3. ```css blocks → applied garden-wide (handled by the render pipeline).
 *
 * This module only owns role 1 (the frontmatter contract). It mirrors
 * theme-tokens.js (the design layer) and is imported by all three consumers:
 * stnd.gd (server cascade), the Obsidian plugin, and the static build.
 *
 * Design principle (inherited from theme-tokens): the design keys ARE the
 * theme tokens — no duplication. Only the keys below are profile-specific.
 */

import { ALL_TOKEN_NAMES } from "./theme-tokens.js";

// ── Profile-only frontmatter keys ──────────────────────────────────
// Each entry: [frontmatterKey, sanitizerType]. The design preset selector
// `theme` and every theme token live in theme-tokens.js, not here.

/** @type {Array<[string, "url" | "text"]>} */
export const PROFILE_FIELDS = [
  ["garden-avatar", "url"], // image: vault path or URL, resolved like any note image
  ["garden-display-name", "text"], // falls back to the username
];

/** All profile-only field names. */
export const PROFILE_FIELD_NAMES = PROFILE_FIELDS.map(([k]) => k);

/**
 * Structural keys: garden-wide decisions that are NOT design tokens.
 *
 * They matter more than the list suggests. Design defaults are dropped when a
 * note declares its own `theme` — a note that picks a theme means it, and
 * inheriting the author's tokens on top would fight it. Structural keys survive
 * that drop, because "which logo does my site wear" is not a design token and
 * has nothing to do with the note's theme.
 *
 * Consumers MUST iterate this list rather than name keys one by one. A key
 * named by hand in only some of the places that read it fails in the worst
 * possible way: it works on plain notes and vanishes on themed ones — a partial
 * failure, far harder to spot than a total one.
 *
 * @type {readonly string[]}
 */
export const STRUCTURAL_KEYS = [
  "garden-domain", // custom domain apex or subdomain
  "garden-brand", // false → hide header/footer · string → keep them, use it as the brand
  "garden-favicon", // image URL used as the site icon, replacing the default set
  "garden-mycelium", // mycelium network opt-in/opt-out
  "garden-launcher", // false → opt garden out of the Launcher for visitors
  "garden-hyphe", // false → disable Hyphe AI indexing and search for the entire account (free + Pro)
  "garden-hyphe-private", // Pro: true → Hyphe also reads this author's private notes (for them alone)
];

/** Structural keys stored as booleans — everything else is taken verbatim. */
const BOOLEAN_STRUCTURAL_KEYS = new Set([
  "garden-mycelium",
  "garden-launcher",
  "garden-hyphe",
  "garden-hyphe-private",
]);

/** The full set of frontmatter keys a profile note meaningfully controls. */
export const PROFILE_KEYS = new Set([
  "theme", // the design preset selector
  ...STRUCTURAL_KEYS,
  ...ALL_TOKEN_NAMES, // every design token
  ...PROFILE_FIELD_NAMES, // avatar, display_name
]);

// ── Extraction ─────────────────────────────────────────────────────

/**
 * Extract the design-default subset of a frontmatter object: the `theme`
 * preset plus every known theme token. These cascade UNDER each note's own
 * frontmatter (author defaults < per-note frontmatter).
 *
 * Null / empty values are skipped so they never shadow a more specific value.
 *
 * @param {Record<string, unknown>} frontmatter
 * @returns {Record<string, unknown>} design defaults (token keys + `theme`)
 */
export function extractDesignDefaults(frontmatter) {
  if (!frontmatter || typeof frontmatter !== "object") return {};
  const out = {};
  const take = (key) => {
    const v = frontmatter[key];
    if (v != null && v !== "") out[key] = v;
  };
  if (frontmatter.theme != null && frontmatter.theme !== "")
    out.theme = frontmatter.theme;
  for (const key of STRUCTURAL_KEYS) {
    const v = frontmatter[key];
    if (v == null || v === "") continue;
    // `false` has to survive the round trip — it is the whole point of
    // `garden-brand: false` and `garden-mycelium: false`, and YAML may hand it over as
    // either a boolean or the string "false".
    out[key] = BOOLEAN_STRUCTURAL_KEYS.has(key) ? v !== "false" && v !== false : v;
  }
  for (const key of ALL_TOKEN_NAMES) take(key);
  return out;
}

/**
 * Extract the full cached profile (design defaults + profile fields) from a
 * profile note's frontmatter — what the Author record caches.
 *
 * @param {Record<string, unknown>} frontmatter
 * @returns {{ design: Record<string, unknown>, avatar?: unknown, display_name?: unknown }}
 */
export function extractProfile(frontmatter) {
  const profile = { design: extractDesignDefaults(frontmatter) };
  for (const [key] of PROFILE_FIELDS) {
    const v = frontmatter?.[key];
    if (v != null && v !== "") profile[key] = v;
  }
  return profile;
}

/**
 * Cascade author design defaults UNDER a note's own frontmatter, so the note
 * wins per-key. Returns a frontmatter object ready for token extraction.
 *
 * @param {Record<string, unknown>} defaults - author design defaults (from the profile note)
 * @param {Record<string, unknown>} frontmatter - the note's own frontmatter
 * @returns {Record<string, unknown>}
 */
export function applyDesignDefaults(defaults, frontmatter) {
  if (!defaults || typeof defaults !== "object") return frontmatter || {};
  return { ...defaults, ...(frontmatter || {}) };
}
