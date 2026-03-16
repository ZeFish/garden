/**
 * Typography Plugin: Punctuation
 *
 * Transforms ASCII punctuation into proper typographic characters.
 * This is the foundation of professional typography.
 *
 * **Transformations**:
 * - `---` → em dash (—)
 * - `--` → em dash (—)
 * - `...` → ellipsis (…)
 * - ` - ` (spaced dash) → en dash with spaces (–)
 *
 * **Why this matters**: Proper punctuation respects 500 years of printing tradition.
 * An em dash (—) is semantically different from two hyphens (--).
 *
 * @plugin typography-punctuation
 * @stage post
 */

import { getRulesForLocale } from "./config.js";
import { transformSafeText } from "./utils.js";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = "en" } = context;
  const rules = getRulesForLocale(locale);

  return transformSafeText(html, (text) => {
    // --- to em dash
    text = text.replace(/---/g, rules.emDash);
    // -- to em dash (Standard Garden preference)
    text = text.replace(/--/g, rules.emDash);
    // ... to ellipsis
    text = text.replace(/\.\.\./g, rules.ellipsis);
    // Spaced dash to en dash
    text = text.replace(/\s+-\s+/g, ` ${rules.enDash} `);
    return text;
  });
};

export const metadata = {
  name: "Punctuation",
  id: "typography-punctuation",
  description:
    "Transforms ASCII punctuation into proper typographic characters (em dash, ellipsis)",
  version: "1.0.0",
  stage: "post",
  priority: 10,
  locale: "all",
};
