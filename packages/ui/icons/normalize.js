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
 * Anything else is looked up in the token map — if not found it's
 * returned as-is so the renderer can decide what to do with it.
 */
export function normalizeIcon(icon) {
  if (!icon) return "";
  if (icon.includes(":")) return icon;
  return tokens[icon] || icon;
}
