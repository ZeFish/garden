/**
 * Standard i18n Utilities
 * Handles language detection from URLs, Cookies, and Headers.
 */

/**
 * Get the user's preferred language from various sources
 * Priority: Cookie > URL > Header > Default
 */
export function detectLanguage(request, cookies, options = {}) {
  const {
    cookieName = "standard-lang",
    supportedLanguages = ["en"],
    defaultLanguage = "en",
  } = options;

  // 1. Check cookie
  const cookieLang = cookies.get(cookieName)?.value;
  if (cookieLang && supportedLanguages.includes(cookieLang)) {
    return cookieLang;
  }

  // 2. Check URL path prefix (/fr/...)
  const url = new URL(request.url);
  const pathSegments = url.pathname.split("/").filter(Boolean);
  if (pathSegments.length > 0 && supportedLanguages.includes(pathSegments[0])) {
    return pathSegments[0];
  }

  // 3. Check Accept-Language header
  const acceptLanguage = request.headers.get("accept-language");
  if (acceptLanguage) {
    const preferredLang = parseAcceptLanguage(
      acceptLanguage,
      supportedLanguages,
    );
    if (preferredLang) return preferredLang;
  }

  return defaultLanguage;
}

/**
 * Parse Accept-Language header
 */
export function parseAcceptLanguage(header, supportedLanguages) {
  const languages = header.split(",").map((lang) => {
    const [code, qValue] = lang.trim().split(";q=");
    const quality = qValue ? parseFloat(qValue) : 1.0;
    return { code: code.split("-")[0].toLowerCase(), quality };
  });

  languages.sort((a, b) => b.quality - a.quality);

  for (const lang of languages) {
    if (supportedLanguages.includes(lang.code)) return lang.code;
  }

  return null;
}

/**
 * Get all supported UI languages
 */
export function getSupportedLanguages() {
  return [
    { code: "en", name: "English" },
    { code: "fr", name: "Français" },
    { code: "de", name: "Deutsch" },
    { code: "it", name: "Italiano" },
    { code: "es", name: "Español" },
  ];
}

/**
 * Get native language name
 */
export function getLanguageName(lang) {
  const names = {
    en: "English",
    fr: "Français",
    de: "Deutsch",
    it: "Italiano",
    es: "Español",
  };
  return names[lang] || lang;
}

export default {
  detectLanguage,
  parseAcceptLanguage,
};
