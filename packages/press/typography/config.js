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
    nonBreakingSpace: '\u00A0',    // Non-breaking space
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
    'a', 'an', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it',
    'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we',
    'the', 'and', 'but', 'for', 'nor', 'yet', 'was', 'are', 'has', 'had',
    'can', 'may', 'will',
  ],
  fr: [
    'à', 'a', 'y', 'un', 'le', 'la', 'de', 'du', 'en', 'ce', 'et', 'ou',
    'où', 'il', 'on', 'je', 'tu', 'me', 'te', 'se', 'ne', 'si', 'ça',
    'au', 'aux', 'les', 'des', 'une', 'son', 'sa', 'ses', 'ton', 'ta',
    'tes', 'mon', 'ma', 'mes', 'nos', 'vos', 'par', 'sur', 'pour', 'dans',
    'avec', 'sans', 'mais', 'donc', 'car', 'qui', 'que', 'quoi', 'dont',
    'est', 'sont', 'ont',
  ],
  de: [
    'an', 'am', 'im', 'in', 'um', 'zu', 'ob', 'da', 'ab', 'der', 'die',
    'das', 'den', 'dem', 'des', 'ein', 'eine', 'und', 'oder', 'aber',
    'denn', 'wenn', 'weil', 'dass', 'als', 'bis', 'für', 'mit', 'nach',
    'seit', 'von', 'vor', 'bei', 'aus', 'über', 'unter', 'ist', 'sind',
    'war', 'hat', 'wird',
  ],
  es: [
    'a', 'y', 'o', 'u', 'e', 'el', 'la', 'lo', 'un', 'en', 'de', 'al',
    'del', 'por', 'con', 'sin', 'los', 'las', 'una', 'pero', 'para',
    'como', 'más', 'muy', 'qué', 'que', 'quien', 'cual', 'son', 'está',
    'han', 'hay', 'fue', 'ser',
  ],
  it: [
    'a', 'e', 'o', 'è', 'i', 'il', 'lo', 'la', 'un', 'in', 'di', 'da',
    'su', 'al', 'del', 'per', 'con', 'gli', 'una', 'dei', 'delle', 'nel',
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
 * Get rules for a specific locale
 * Falls back to English if locale not found
 */
export function getRulesForLocale(locale = 'en') {
  return typographyRules[locale] || typographyRules.en;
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
