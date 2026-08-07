/**
 * Typography Plugin: Spacing
 *
 * Binds punctuation to the word it belongs to, so a line break never leaves
 * a lone `?`, `:` or `»` at the start of a line.
 *
 * **Two layers, deliberately separate**:
 *
 * 1. *Hardening* (all locales) — when the author already typed a space before
 *    a high punctuation mark, that space becomes a non-breaking space. This is
 *    language-agnostic on purpose: no language puts a *breaking* space there.
 *    English never writes `word ?`, so the rule is a no-op on English text;
 *    French writes it constantly, and the rule fixes it whatever the declared
 *    locale is. That matters because a garden hosts notes in any language and
 *    the locale is rarely declared.
 *
 * 2. *Insertion* (French only) — when the space is missing entirely
 *    (`comment?`), French typography wants one. This layer only runs for
 *    `locale: "fr"` because inserting a space is a real edit, not a repair,
 *    and it must never fire on `12:30`, `https://`, or `key:value`.
 *
 * **Which space**: U+00A0 (`&nbsp;`) — the same width as a word space, so the
 * text keeps the rhythm the author saw while writing. Strict French
 * typography prefers U+202F (narrow no-break space); it is available as
 * `rules.narrowNoBreakSpace` if a locale ever wants to opt into it.
 *
 * @plugin typography-spacing
 * @stage post
 */

import { getRulesForLocale } from "./config.js";
import { transformSafeText } from "./utils.js";

/** Marks that take a space before them in French: `: ; ! ?` plus `%` and `‰`. */
const HIGH_PUNCTUATION = "!?:;%‰";

/** Any space-ish character an author might have typed before punctuation. */
const SPACE_CLASS = "[ \\t\\u00A0\\u202F\\u2009]";

/**
 * Characters a French space-insertion may legitimately follow: a letter, a
 * digit, a closing quote, or a closing bracket. Never another punctuation
 * mark — `?!` must stay `?!`.
 */
const INSERT_AFTER = "[\\p{L}\\p{N}\\u2019\"'»)\\]]";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = "en" } = context;
  const rules = getRulesForLocale(locale);
  const nbsp = rules.nonBreakingSpace;

  return transformSafeText(html, (text) => {
    // ── Layer 1 · Hardening (all locales) ────────────────────
    // An existing space before high punctuation becomes non-breaking.
    // Runs of spaces collapse to a single one.
    text = text.replace(
      new RegExp(`${SPACE_CLASS}+(?=[${HIGH_PUNCTUATION}])`, "g"),
      nbsp,
    );

    // Guillemets hug their content on both sides.
    text = text.replace(new RegExp(`«${SPACE_CLASS}+`, "g"), `«${nbsp}`);
    text = text.replace(new RegExp(`${SPACE_CLASS}+»`, "g"), `${nbsp}»`);

    // An em/en dash used parenthetically hugs the *preceding* word, so it can
    // never open a line on its own. The space after it stays breakable — that
    // is where the line is allowed to turn.
    text = text.replace(
      new RegExp(`${SPACE_CLASS}+(?=[\\u2013\\u2014]${SPACE_CLASS})`, "g"),
      nbsp,
    );

    // ── Layer 2 · Insertion (French only) ────────────────────
    if (locale === "fr") {
      // `mot?` → `mot ?`. A run of marks (`?!`) takes one space, before the run.
      text = text.replace(
        new RegExp(`(${INSERT_AFTER})([!?;]+)`, "gu"),
        `$1${nbsp}$2`,
      );

      // The colon is the dangerous one: `12:30`, `https://`, `key:value` must
      // survive untouched. So only insert when the colon actually ends a
      // segment — followed by whitespace or the end of the text node.
      text = text.replace(
        new RegExp(`(${INSERT_AFTER})(:)(?=\\s|$)`, "gu"),
        `$1${nbsp}$2`,
      );

      // Guillemets that were typed tight.
      text = text.replace(
        new RegExp(`«(?!${SPACE_CLASS})`, "g"),
        `«${nbsp}`,
      );
      text = text.replace(
        new RegExp(`(?<!${SPACE_CLASS})»`, "g"),
        `${nbsp}»`,
      );
    }

    return text;
  });
};

export const metadata = {
  name: "Spacing",
  id: "typography-spacing",
  description:
    "Binds punctuation to its word with non-breaking spaces (French spacing rules)",
  version: "2.0.0",
  stage: "post",
  priority: 30,
  locale: "all",
};
