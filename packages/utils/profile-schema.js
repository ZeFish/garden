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
  ["avatar", "url"], // image: vault path or URL, resolved like any note image
  ["display_name", "text"], // falls back to the username
];

/** All profile-only field names. */
export const PROFILE_FIELD_NAMES = PROFILE_FIELDS.map(([k]) => k);

/** The full set of frontmatter keys a profile note meaningfully controls. */
export const PROFILE_KEYS = new Set([
  "theme", // the design preset selector
  "garden-brand", // false → hide header/footer · string → keep them, use it as the brand
  "garden-favicon", // image URL used as the site icon, replacing the default set
  "mycelium", // mycelium network opt-in/opt-out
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
  if (frontmatter['garden-brand'] != null && frontmatter['garden-brand'] !== "")
    out['garden-brand'] = frontmatter['garden-brand'];
  if (frontmatter['garden-favicon'] != null && frontmatter['garden-favicon'] !== "")
    out['garden-favicon'] = frontmatter['garden-favicon'];
  if (frontmatter.mycelium != null && frontmatter.mycelium !== "") {
    out.mycelium = frontmatter.mycelium === "false" || frontmatter.mycelium === false ? false : true;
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
