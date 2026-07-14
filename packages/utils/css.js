/**
 * CSS Sanitization Utilities
 *
 * Security-critical utilities for sanitizing CSS values to prevent CSS injection attacks.
 */

/**
 * Sanitize CSS color value to prevent CSS injection attacks
 * Allows: hex (#rgb, #rrggbb, #rrggbbaa), rgb/rgba, hsl/hsla, oklch, named colors
 *
 * @param {string | undefined} value - The color value to sanitize
 * @returns {string | null} - The sanitized color value, or null if invalid
 */
export function sanitizeCssColor(value) {
  if (!value || typeof value !== "string") return null;

  const trimmed = value.trim();

  // Allow hex colors: #rgb, #rrggbb, #rrggbbaa
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }

  // Allow rgb/rgba: rgb(r, g, b) or rgba(r, g, b, a)
  if (
    /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(\s*,\s*[\d.]+)?\s*\)$/.test(trimmed)
  ) {
    return trimmed;
  }

  // Allow hsl/hsla: hsl(h, s%, l%) or hsla(h, s%, l%, a)
  if (
    /^hsla?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%(\s*,\s*[\d.]+)?\s*\)$/.test(trimmed)
  ) {
    return trimmed;
  }

  // Allow oklch: oklch(l c h) or oklch(l c h / a)
  if (
    /^oklch\(\s*[\d.]+%?\s+[\d.]+%?\s+[\d.]+(?:deg|rad|turn)?\s*(?:\/\s*[\d.]+%?)?\s*\)$/i.test(trimmed)
  ) {
    return trimmed;
  }

  // Allow common named colors (basic CSS color keywords)
  const namedColors =
    /^(black|white|red|green|blue|yellow|orange|purple|pink|brown|gray|grey|transparent|currentColor)$/i;
  if (namedColors.test(trimmed)) {
    return trimmed;
  }

  // Invalid or potentially malicious value - reject
  return null;
}

/**
 * Sanitize CSS font-family value to prevent injection
 * Allows: comma-separated identifiers with letters, numbers, spaces, hyphens, and quotes
 *
 * @param {string | undefined} value
 * @returns {string | null}
 */
export function sanitizeCssFontFamily(value) {
  if (!value || typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  // Allow quoted or unquoted names separated by commas
  // Examples: "Inter", "IBM Plex Mono", "Newsreader", "Inter", "system-ui", serif
  const familyToken = `(?:"[^"\\n]+"|'[^'\\n]+'|[a-zA-Z0-9\\-\\s]+)`;
  const familyList = new RegExp(`^${familyToken}(\\s*,\\s*${familyToken})*$`);

  if (!familyList.test(trimmed)) return null;
  return trimmed;
}

/**
 * Sanitize numeric CSS token values (unitless or with units)
 * Allows: plain numbers, px, rem, em, %, ch, vw, vh
 *
 * @param {string | number | undefined} value
 * @returns {string | null}
 */
export function sanitizeCssNumber(value) {
  if (value === undefined || value === null) return null;

  const text = String(value).trim();
  if (!text) return null;

  if (/^[\d.]+(px|rem|em|%|ch|vw|vh)?$/.test(text)) {
    return text;
  }

  return null;
}

/**
 * Sanitize a general CSS property value (font-feature-settings, font-variation-settings,
 * font-style, letter-spacing, line-height, etc.).
 *
 * Allows:
 *  - Numbers with optional units: 1.4, 16px, 1.2em, 120%, 0.95
 *  - CSS keywords: normal, italic, oblique, bold, inherit, initial, unset, none, auto
 *  - Quoted OpenType tags: "liga" 1, "kern" on, "smcp", "wght" 450
 *  - Comma-separated lists of the above (font-feature-settings, font-variation-settings)
 *
 * Rejects anything with semicolons, curly braces, url(), expression(), or other
 * injection vectors.
 *
 * @param {string | number | undefined} value
 * @returns {string | null}
 */
export function sanitizeCssValue(value) {
  if (value === undefined || value === null) return null;

  const text = String(value).trim();
  if (!text || text.length > 500) return null;

  // Block obvious injection patterns
  if (/[{};]/.test(text)) return null;
  if (/\b(url|expression|javascript|import|@)\s*\(/i.test(text)) return null;
  if (/<|>/.test(text)) return null;
  // Block CSS escape sequences that could bypass other checks
  if (/\\[0-9a-fA-F]/.test(text)) return null;

  // Allow: alphanumeric, spaces, commas, quotes, parentheses (for functions
  // like oblique 14deg), dots, hyphens, underscores, forward slashes (for
  // shorthand like 1.2/1.4), percent signs, plus signs
  if (/^[a-zA-Z0-9\s,."'\-_/%()+]+$/.test(text)) {
    return text;
  }

  return null;
}
