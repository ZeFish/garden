/**
 * Typography Plugin: Spacing
 *
 * Applies locale-specific spacing rules, particularly important for French typography.
 *
 * **French Rules** (the most complex):
 * - Thin space before: `:`, `;`, `!`, `?`
 * - Thin space inside guillemets: `«text»` → `« text »`
 *
 * **Why this matters**: French typography has specific spacing requirements
 * that differ from English. Ignoring them looks unprofessional to French readers.
 *
 * **English/Other**: No special spacing rules (this plugin is mostly transparent)
 *
 * @plugin typography-spacing
 * @stage post
 */

import { getRulesForLocale } from "./config.js";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = "en" } = context;
  const rules = getRulesForLocale(locale);

  // Split HTML into tags and text
  const parts = html.split(/(<[^>]+>)/g);

  return parts
    .map((part) => {
      // Skip HTML tags
      if (part.startsWith("<") && part.endsWith(">")) {
        return part;
      }

      let text = part;
      // French-specific spacing
      if (locale === "fr") {
        // Add thin space before high punctuation (:;!?)
        text = text.replace(/\s*([:;!?])/g, `${rules.thinSpace}$1`);

        // Add thin space inside guillemets
        text = text.replace(/«\s*/g, `«${rules.thinSpace}`);
        text = text.replace(/\s*»/g, `${rules.thinSpace}»`);
      }

      return text;
    })
    .join("");
};

export const metadata = {
  name: "Spacing",
  id: "typography-spacing",
  description:
    "Applies locale-specific spacing rules (particularly for French)",
  version: "1.0.0",
  stage: "post",
  priority: 30,
  locale: "all", // Runs for all but only transforms French
};
