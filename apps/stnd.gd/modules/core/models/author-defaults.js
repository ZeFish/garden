/**
 * Author Defaults (profile.standard.md)
 *
 * Parses author-level defaults from a profile.standard.md file.
 * - Extracts frontmatter (theme, temperament, tokens, etc.)
 * - Extracts the FIRST fenced CSS block (```css ... ```)
 *
 * This helper does NOT sanitize CSS or tokens. That happens at the application boundary.
 */

import { parseFrontmatter } from "@stnd/press/helpers";

/**
 * @typedef {Object} AuthorDefaults
 * @property {Record<string, any>} frontmatter
 * @property {string | undefined} [css]
 * @property {string[]} warnings
 */

/**
 * Extract the first fenced CSS block from a markdown string.
 * Supports:
 *   ```css
 *   ...
 *   ```
 *
 * @param markdown
 * @returns CSS string or undefined
 */
/** @param {string} markdown @returns {string | undefined} */
export function extractFirstCssBlock(markdown) {
  if (!markdown || typeof markdown !== "string") return undefined;

  const match = markdown.match(/```css\s*([\s\S]*?)```/i);
  if (!match) return undefined;

  const css = match[1]?.trim();
  return css && css.length > 0 ? css : undefined;
}

/** @param {string} css @returns {Record<string, string>} */
function extractCssVariables(css) {
  /** @type {Record<string, string>} */
  const vars = {};
  if (!css || typeof css !== "string") return vars;

  const regex = /--([a-zA-Z0-9\-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = regex.exec(css))) {
    const key = `--${match[1]}`;
    const value = String(match[2]).trim();
    if (value) {
      vars[key] = value;
    }
  }
  return vars;
}

/**
 * Map CSS custom properties (--key: value) to frontmatter keys.
 * Uses canonical token names only — no legacy aliases.
 *
 * Special cases: --color-accent → "accent", --color-foreground → "foreground",
 * --color-background → "background" (the CSS var has a "color-" prefix that
 * the frontmatter key drops).
 *
 * @param {Record<string, string>} vars
 */
function mapCssVarsToFrontmatter(vars) {
  /** @type {Record<string, any>} */
  const mapped = {};

  // CSS var name prefixes that get dropped for the frontmatter key
  const PREFIX_RENAMES = {
    "--color-accent": "accent",
    "--color-foreground": "foreground",
    "--color-background": "background",
  };

  for (const [key, value] of Object.entries(vars)) {
    if (!key.startsWith("--") || !value) continue;

    // Check for special prefix renames first
    if (PREFIX_RENAMES[key]) {
      mapped[PREFIX_RENAMES[key]] = value;
    } else {
      // Generic: --{token-name} → "{token-name}" frontmatter key
      mapped[key.slice(2)] = value;
    }
  }

  return mapped;
}

/**
 * Parse author defaults from profile.standard.md content.
 * Returns frontmatter and the first CSS code block.
 *
 * Priority rules are applied by the caller (note > author > temperament > garden).
 *
 * @param markdown
 * @returns AuthorDefaults
 */
/** @param {string} markdown @returns {AuthorDefaults} */
export function parseProfileStandardDefaults(markdown) {
  /** @type {string[]} */
  const warnings = [];

  if (!markdown || typeof markdown !== "string") {
    warnings.push("profile.standard.md is empty or invalid");
    return { frontmatter: {}, warnings };
  }

  /** @type {Record<string, any>} */
  let frontmatter = {};
  try {
    const parsed = parseFrontmatter(markdown);
    frontmatter = parsed?.frontmatter || {};
  } catch (err) {
    warnings.push("failed to parse frontmatter");
  }

  const css = extractFirstCssBlock(markdown);

  if (!css) {
    warnings.push("no css block found");
  }

  // Extract CSS variables and map to frontmatter defaults
  const cssVars = css ? extractCssVariables(css) : {};
  const mapped = mapCssVarsToFrontmatter(cssVars);

  // Author defaults should not override explicit frontmatter in the profile file
  const mergedFrontmatter = {
    ...mapped,
    ...frontmatter,
  };

  return {
    frontmatter: mergedFrontmatter,
    css,
    warnings,
  };
}

/**
 * Merge author defaults into a note's frontmatter.
 * Note values win over author defaults.
 *
 * @param noteFrontmatter
 * @param authorFrontmatter
 */
/**
 * @param {Record<string, any>} noteFrontmatter
 * @param {Record<string, any>} authorFrontmatter
 * @returns {Record<string, any>}
 */
export function mergeAuthorDefaults(noteFrontmatter, authorFrontmatter) {
  return {
    ...(authorFrontmatter || {}),
    ...(noteFrontmatter || {}),
  };
}
