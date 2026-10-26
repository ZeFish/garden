/**
 * The Workshop's overrides as a note's frontmatter.
 *
 * The framework's rule is "frontmatter key = CSS custom property minus the `--`", and the
 * keys a note may set are defined once, in `@stnd/utils/theme-tokens`. This writes exactly
 * those; a token with no frontmatter key is kept as a YAML comment, so nothing is lost
 * silently.
 */
import { ALL_TOKEN_NAMES, QUOTED_TOKEN_SET } from "@stnd/utils/theme-tokens";

const KNOWN = new Set(ALL_TOKEN_NAMES);
const bare = (token) => token.replace(/^--/, "");

/** A YAML scalar: plain when that is unambiguous, double-quoted otherwise. */
export function yamlScalar(value) {
  const text = String(value).trim();
  const plain = /^[A-Za-z0-9.%+\-][^:#]*$/.test(text) && !/\s#|:\s/.test(text) && !/^(true|false|null|yes|no|on|off|~)$/i.test(text);
  return plain ? text : JSON.stringify(text);
}

/**
 * @param {Record<string, string>} overrides  token -> value, as the panel recorded them
 * @param {{ theme?: string }} [options]
 * @returns {string} a `---` block, or "" when there is nothing to say
 */
export function toFrontmatter(overrides, { theme = "" } = {}) {
  const lines = [];
  if (theme) lines.push(`theme: ${yamlScalar(theme)}`);
  const unsupported = [];

  for (const [token, value] of Object.entries(overrides ?? {})) {
    const key = bare(token);
    if (value == null || String(value).trim() === "") continue;
    if (!KNOWN.has(key)) {
      unsupported.push(`# ${token}: ${value}  (no frontmatter key; use the CSS export)`);
      continue;
    }
    const text = QUOTED_TOKEN_SET.has(key) ? JSON.stringify(String(value).trim().replace(/^["']|["']$/g, "")) : yamlScalar(value);
    lines.push(`${key}: ${text}`);
  }

  if (lines.length === 0 && unsupported.length === 0) return "";
  return `---\n${[...lines, ...unsupported].join("\n")}\n---\n`;
}
