/**
 * Typography Plugin: Orphan Prevention
 *
 * Prevents orphans—short words left alone at the end of a line.
 * Uses non-breaking spaces after common short words.
 *
 * **Why this matters**: Orphans (like "the" or "a" alone on a line) create
 * awkward line breaks that reduce readability. This is a core principle of
 * professional typesetting.
 *
 * **How it works**: Replaces regular spaces after short words (articles,
 * prepositions, conjunctions) with non-breaking spaces, forcing the next
 * word to stay with them.
 *
 * **Locale-aware**: Each language has its own set of orphan words.
 *
 * @plugin typography-orphans
 * @stage post
 */

import { getRulesForLocale, getOrphanWordsForLocale } from "./config.js";
import { transformSafeText } from "./utils.js";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = "en" } = context;
  const rules = getRulesForLocale(locale);
  const orphanWordList = getOrphanWordsForLocale(locale);

  let result = html;

  // For each orphan word, replace space after it with non-breaking space
  orphanWordList.forEach((word) => {
    result = transformSafeText(result, (text) => {
      const regex = new RegExp(`\\b(${word})\\s+`, "gi");
      return text.replace(regex, (match, capturedWord) => {
        return capturedWord + rules.nonBreakingSpace;
      });
    });
  });

  return result;
};

export const metadata = {
  name: "Orphan Prevention",
  id: "typography-orphans",
  description: "Prevents orphan words at line ends using non-breaking spaces",
  version: "1.0.0",
  stage: "post",
  priority: 40,
  locale: "all",
};
