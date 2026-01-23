/**
 * Filename utilities (shared toolbox)
 *
 * Goals:
 * - Cross-platform safe filenames (no reserved characters, reasonable length)
 * - Deterministic, lowercase, dash-separated
 * - No backward-compat shims: this is the single source of truth
 */

const DEFAULT_FALLBACK = "untitled";
const MAX_LENGTH = 200;

/**
 * Sanitize a string into a safe filename stem.
 *
 * Rules:
 * - Normalize accents away (NFD)
 * - Drop apostrophes
 * - Replace any non [a-z0-9] with a single dash
 * - Trim leading/trailing dashes
 * - Collapse multiple dashes
 * - Lowercase
 * - Enforce max length
 * - Ensure non-empty by falling back
 * - Avoid awkward ultra-short names by appending "-note" when < 3 chars
 *
 * @param {string} value - Desired filename stem
 * @param {string} fallback - Fallback if sanitization empties the string
 * @returns {string} safe filename stem (no extension)
 */
export function sanitizeFilename(value, fallback = DEFAULT_FALLBACK) {
  const raw =
    typeof value === "string" && value.trim().length > 0
      ? value.trim()
      : fallback;

  let safe = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/['’‘]/g, "") // remove apostrophes
    .replace(/[^a-z0-9]+/gi, "-") // replace non-alnum with dash
    .replace(/-{2,}/g, "-") // collapse dashes
    .replace(/^-+|-+$/g, "") // trim dashes
    .toLowerCase()
    .slice(0, MAX_LENGTH);

  if (!safe) {
    safe = fallback;
  }

  if (safe.length < 3) {
    safe = `${safe}-note`;
  }

  return safe;
}

/**
 * Ensure a filename stem is unique within a set by appending an incrementing suffix.
 *
 * @param {string} base - Base filename stem (already sanitized)
 * @param {Set<string>} used - Set of stems already used
 * @returns {string} unique filename stem
 */
export function makeUniqueFilename(base, used) {
  if (!used || !(used instanceof Set)) {
    throw new Error("makeUniqueFilename requires a Set of used filenames");
  }

  if (!used.has(base)) {
    return base;
  }

  let counter = 1;
  let candidate = `${base}-${counter}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

export const filenameConstants = {
  DEFAULT_FALLBACK,
  MAX_LENGTH,
};
