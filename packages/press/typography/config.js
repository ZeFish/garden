/**
 * Typography Configuration & Rules
 * 
 * Classical typography rules for multiple locales, based on 500 years
 * of printing tradition. These are the DNA of beautiful text.
 * 
 * @module typography-config
 */

/**
 * Typography Rules by Locale
 * 
 * Each locale defines proper characters for quotes, dashes, spaces, and punctuation.
 * These aren't arbitrary—they're based on centuries of typographic tradition.
 */
export const typographyRules = {
  en: {
    thinSpace: '\u2009',           // Thin space
    nonBreakingSpace: '\u00A0',    // Non-breaking space (&nbsp;)
    narrowNoBreakSpace: '\u202F', // Narrow no-break space (strict French)
    emDash: '\u2014',              // — (em dash)
    enDash: '\u2013',              // – (en dash)
    ellipsis: '\u2026',            // … (ellipsis)
    leftDoubleQuote: '\u201C',     // " (left double quote)
    rightDoubleQuote: '\u201D',    // " (right double quote)
    leftSingleQuote: '\u2018',     // ' (left single quote)
    rightSingleQuote: '\u2019',    // ' (right single quote)
    apostrophe: '\u2019',          // ' (apostrophe)
    numberSeparator: ',',          // 1,000
    decimalSeparator: '.',         // 3.14
  },
  fr: {
    thinSpace: '\u2009',
    nonBreakingSpace: '\u00A0',
    narrowNoBreakSpace: '\u202F',
    emDash: '\u2014',
    enDash: '\u2013',
    ellipsis: '\u2026',
    leftDoubleQuote: '\u00AB',     // « (guillemet)
    rightDoubleQuote: '\u00BB',    // » (guillemet)
    leftSingleQuote: '\u2018',
    rightSingleQuote: '\u2019',
    apostrophe: '\u2019',
    numberSeparator: '\u2009',     // 1 000 (thin space)
    decimalSeparator: ',',         // 3,14
  },
  de: {
    thinSpace: '\u2009',
    nonBreakingSpace: '\u00A0',
    narrowNoBreakSpace: '\u202F',
    emDash: '\u2014',
    enDash: '\u2013',
    ellipsis: '\u2026',
    leftDoubleQuote: '\u201E',     // „ (low double quote)
    rightDoubleQuote: '\u201C',    // " (high double quote)
    leftSingleQuote: '\u201A',     // ‚ (low single quote)
    rightSingleQuote: '\u2018',    // ' (high single quote)
    apostrophe: '\u2019',
    numberSeparator: '.',          // 1.000
    decimalSeparator: ',',         // 3,14
  },
  es: {
    thinSpace: '\u2009',
    nonBreakingSpace: '\u00A0',
    narrowNoBreakSpace: '\u202F',
    emDash: '\u2014',
    enDash: '\u2013',
    ellipsis: '\u2026',
    leftDoubleQuote: '\u00AB',     // « (guillemet)
    rightDoubleQuote: '\u00BB',    // »
    leftSingleQuote: '\u2018',
    rightSingleQuote: '\u2019',
    apostrophe: '\u2019',
    numberSeparator: '.',          // 1.000
    decimalSeparator: ',',         // 3,14
  },
  it: {
    thinSpace: '\u2009',
    nonBreakingSpace: '\u00A0',
    narrowNoBreakSpace: '\u202F',
    emDash: '\u2014',
    enDash: '\u2013',
    ellipsis: '\u2026',
    leftDoubleQuote: '\u00AB',     // «
    rightDoubleQuote: '\u00BB',    // »
    leftSingleQuote: '\u2018',
    rightSingleQuote: '\u2019',
    apostrophe: '\u2019',
    numberSeparator: '.',          // 1.000
    decimalSeparator: ',',         // 3,14
  },
};

/**
 * Global Symbols (Locale-Independent)
 * 
 * These symbols are universal and don't change based on language.
 */
export const globalSymbols = {
  rightArrow: '\u2192',          // →
  leftArrow: '\u2190',           // ←
  upArrow: '\u2191',             // ↑
  downArrow: '\u2193',           // ↓
  doubleRightArrow: '\u21D2',    // ⇒
  doubleLeftArrow: '\u21D0',     // ⇐
  leftRightArrow: '\u2194',      // ↔
  multiplication: '\u00D7',      // ×
  plusMinus: '\u00B1',           // ±
  notEqual: '\u2260',            // ≠
  lessThanEqual: '\u2264',       // ≤
  greaterThanEqual: '\u2265',    // ≥
  approximately: '\u2248',       // ≈
  copyright: '\u00A9',           // ©
  registered: '\u00AE',          // ®
  trademark: '\u2122',           // ™
  degree: '\u00B0',              // °
  bullet: '\u2022',              // •
  middleDot: '\u00B7',           // ·
};

/**
 * Orphan Words by Locale
 * 
 * Short words that should never be left alone at the end of a line.
 * We use non-breaking spaces after these to prevent awkward breaks.
 */
export const orphanWords = {
  en: [
    // ≤2 char words are handled by the blanket rule in orphans.js
    'the', 'and', 'but', 'for', 'nor', 'yet', 'was', 'are', 'has', 'had',
    'can', 'may', 'will',
  ],
  fr: [
    // ≤2 char words are handled by the blanket rule in orphans.js
    'aux', 'les', 'des', 'une', 'son', 'ses', 'ton',
    'tes', 'mon', 'mes', 'nos', 'vos', 'par', 'sur', 'pour', 'dans',
    'avec', 'sans', 'mais', 'donc', 'car', 'qui', 'que', 'quoi', 'dont',
    'est', 'sont', 'ont',
  ],
  de: [
    // ≤2 char words are handled by the blanket rule in orphans.js
    'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'und', 'oder', 'aber',
    'denn', 'wenn', 'weil', 'dass', 'als', 'bis', 'für', 'mit', 'nach',
    'seit', 'von', 'vor', 'bei', 'aus', 'über', 'unter', 'ist', 'sind',
    'war', 'hat', 'wird',
  ],
  es: [
    // ≤2 char words are handled by the blanket rule in orphans.js
    'del', 'por', 'con', 'sin', 'los', 'las', 'una', 'pero', 'para',
    'como', 'más', 'muy', 'qué', 'que', 'quien', 'cual', 'son', 'está',
    'han', 'hay', 'fue', 'ser',
  ],
  it: [
    // ≤2 char words are handled by the blanket rule in orphans.js
    'del', 'per', 'con', 'gli', 'una', 'dei', 'delle', 'nel',
    'alla', 'dalla', 'sulla', 'come', 'più', 'che', 'chi', 'cui', 'dove',
    'sono', 'hanno', 'stato',
  ],
};

/**
 * Common Fractions
 * 
 * ASCII fractions that should be replaced with proper Unicode characters
 * for professional typography.
 */
export const fractionMap = {
  '1/2': '½',
  '1/3': '⅓',
  '2/3': '⅔',
  '1/4': '¼',
  '3/4': '¾',
  '1/8': '⅛',
  '3/8': '⅜',
  '5/8': '⅝',
  '7/8': '⅞',
};

/**
 * Content Protection Regex
 * 
 * These patterns identify content that should NOT be modified by typography rules.
 * We "protect" these during processing and restore them afterward.
 */
export const protectionPatterns = {
  url: /https?:\/\/[^\s<>"]+/gi,
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  dateDash: /\b\d{4}-\d{2}-\d{2}\b/g,
  dateSlash: /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g,
  year: /\b(19|20)\d{2}\b/g,
  codePath: /[a-z_]+\/[a-z_]+(?:\/[a-z_]+)*/gi,
};

/**
 * Reduce a language tag to the base locale these rules are keyed on.
 *
 * Authors write what their editor gives them — `fr-CA`, `fr_CA`, `FR`, or
 * a full `Français`. Typographic rules only vary by language here, not by
 * region, so `fr-CA` and `fr-FR` both resolve to `fr`.
 */
export function normalizeLocale(locale) {
  if (typeof locale !== 'string') return 'en';
  const base = locale.trim().toLowerCase().split(/[-_]/)[0];
  return base || 'en';
}

/**
 * Get rules for a specific locale
 * Falls back to English if locale not found
 */
export function getRulesForLocale(locale = 'en') {
  return typographyRules[normalizeLocale(locale)] || typographyRules.en;
}

/**
 * Get orphan words for a specific locale
 */
export function getOrphanWordsForLocale(locale = 'en') {
  return orphanWords[locale] || orphanWords.en;
}

/**
 * Default configuration
 */
export const defaultConfig = {
  enableSmartQuotes: true,
  enablePunctuation: true,
  enableWidowPrevention: true,
  enableOrphanPrevention: true,
  enableSpacing: true,
  enableFractions: true,
  enableArrowsAndSymbols: true,
  enableNumberFormatting: false,
  defaultLocale: 'en',
  excludeSelectors: 'code, pre, script, style, samp, kbd, var',
  excludeFromWidows: 'h1, h2, h3, h4, h5, h6',
  enableEmojiReplacement: true,
};
