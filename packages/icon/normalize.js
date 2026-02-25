import { tokens } from "./tokens.js";

/**
 * Normalize an icon identifier.
 *
 * - Token:   "search"         → "ph:magnifying-glass"
 * - Iconify: "ph:house"       → "ph:house"        (pass-through)
 * - Iconify: "lucide:search"  → "lucide:search"   (pass-through)
 * - Empty:   ""               → ""
 *
 * Any string containing ":" is treated as a valid Iconify id.
 * Anything else is looked up in the token map — if not found,
 * falls back to `{library}:{icon}` when a library prefix is set,
 * or returns the raw string as last resort.
 *
 * @param {string} icon
 * @param {Record<string, string>} tokenMap
 * @param {string} [library]  — Iconify prefix, e.g. "bx", "lucide"
 */
export function normalizeIcon(icon, tokenMap = tokens, library = "") {
  if (!icon) return "";
  if (icon.includes(":")) return icon;
  return tokenMap[icon] ?? tokens[icon] ?? (library ? `${library}:${icon}` : icon);
}
