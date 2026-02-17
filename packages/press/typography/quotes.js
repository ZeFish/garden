/**
 * Typography Plugin: Smart Quotes
 *
 * Replaces straight quotes with proper curly quotes based on context and locale.
 *
 * **Transformations**:
 * - `"text"` → "text" (locale-specific)
 * - `'text'` → 'text' (locale-specific)
 * - `it's` → it's (proper apostrophe)
 *
 * **Why this matters**: Straight quotes ("') are a typewriter compromise.
 * Proper typesetting uses directional quotes that show opening and closing.
 *
 * **Locale Support**:
 * - English: "text" and 'text'
 * - French: «text» and 'text'
 * - German: „text" and ‚text'
 *
 * @plugin typography-quotes
 * @stage post
 */

import { getRulesForLocale } from "./config.js";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = "en" } = context;
  const rules = getRulesForLocale(locale);

  let result = html;

  // Handle HTML entities first
  result = result.replace(/&quot;/g, '"');
  result = result.replace(/&#39;/g, "'");

  // Split HTML into tags and text
  // We only want to transform quotes in text, not in HTML attributes
  const parts = result.split(/(<[^>]+>)/g);

  result = parts
    .map((part, index) => {
      // Skip HTML tags (odd indices after split)
      if (part.startsWith("<") && part.endsWith(">")) {
        return part;
      }

      // Transform quotes in text content
      let text = part;

      // Opening double quote: After whitespace or start, before non-whitespace
      text = text.replace(/(\W|^)"(\S)/g, `$1${rules.leftDoubleQuote}$2`);

      // Closing double quote: After non-whitespace, before whitespace or end
      text = text.replace(/(\S)"(\W|$)/g, `$1${rules.rightDoubleQuote}$2`);

      // Opening single quote: After whitespace or start, before non-whitespace
      text = text.replace(/(\W|^)'(\S)/g, `$1${rules.leftSingleQuote}$2`);

      // Closing single quote: After non-whitespace, before whitespace or end
      text = text.replace(/(\S)'(\W|$)/g, `$1${rules.rightSingleQuote}$2`);

      // Apostrophes: Between word characters (it's, don't)
      text = text.replace(/(\w)'(\w)/g, `$1${rules.apostrophe}$2`);

      return text;
    })
    .join("");

  return result;
};

export const metadata = {
  name: "Smart Quotes",
  id: "typography-quotes",
  description:
    "Replaces straight quotes with proper curly quotes based on locale",
  version: "1.0.0",
  stage: "post",
  priority: 15,
  locale: "all",
};
