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

  // Blanket rule: any standalone word of 1-2 characters binds to the next
  // word with a non-breaking space. At that length, words are virtually
  // always function words (articles, prepositions, conjunctions) in any
  // language — there is no meaningful content word that short.
  result = transformSafeText(result, (text) => {
    let prev;
    let current = text;
    do {
      prev = current;
      current = current.replace(
        /(^|[\s\u00A0\u202F])([^\s\u00A0\u202F]{1,2})[ \t\r\n]+/g,
        (match, before, word) => {
          // A token with no letter or digit is punctuation, not a word. A lone
          // `?`, `:` or an em dash belongs to what comes *before* it (the spacing
          // plugin binds it there) and must stay breakable on its right.
          // Binding it forward is what pushed `? La vue` onto the next line
          // as one unbreakable block.
          if (!/[\p{L}\p{N}]/u.test(word)) return match;
          return before + word + rules.nonBreakingSpace;
        },
      );
    } while (current !== prev);
    return current;
  });

  // Dictionary-based rule: longer function words (les, avec, dans, pour…)
  orphanWordList.forEach((word) => {
    result = transformSafeText(result, (text) => {
      // Use (^|[\s\u00A0]) instead of \b — \b only works with ASCII word
      // characters and misses accented words like "à", "où", "un", etc.
      const regex = new RegExp(
        `(^|[\\s\\u00A0\\u202F])(${word})[ \\t\\r\\n]+`,
        "gi",
      );
      let prev;
      let current = text;
      do {
        prev = current;
        current = current.replace(regex, (match, before, capturedWord) => {
          return before + capturedWord + rules.nonBreakingSpace;
        });
      } while (current !== prev);
      return current;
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
