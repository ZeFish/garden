/**
 * Standard Garden i18n Utilities
 * 
 * Helper functions for UI translation.
 * Separates Interface Language (UI) from Content Language (Typography).
 */

import { ui, type UiLanguage, type UiKey } from './ui';

/**
 * Get translation function for a specific language
 * 
 * @param lang - The UI language (en, fr, de, it, es)
 * @returns Translation function
 * 
 * @example
 * const t = useTranslations('fr');
 * console.log(t('nav.home')); // "Accueil"
 */
export function useTranslations(lang: UiLanguage) {
  return function t(key: UiKey): string {
    return ui[lang][key] || ui['en'][key] || key;
  }
}

/**
 * Get the user's preferred UI language from various sources
 * 
 * Priority:
 * 1. Cookie (user explicitly set)
 * 2. URL path prefix (/fr/note)
 * 3. Accept-Language header
 * 4. Default to 'en'
 * 
 * @param request - The Astro request object
 * @param cookies - The Astro cookies object
 * @returns The UI language
 */
export function getUiLanguage(request: Request, cookies: any): UiLanguage {
  // 1. Check cookie (explicit user preference)
  const cookieLang = cookies.get('standard-ui-lang')?.value;
  if (cookieLang && isValidUiLanguage(cookieLang)) {
    return cookieLang as UiLanguage;
  }
  
  // 2. Check URL path prefix
  const url = new URL(request.url);
  const pathSegments = url.pathname.split('/').filter(Boolean);
  if (pathSegments.length > 0 && isValidUiLanguage(pathSegments[0])) {
    return pathSegments[0] as UiLanguage;
  }
  
  // 3. Check Accept-Language header
  const acceptLanguage = request.headers.get('accept-language');
  if (acceptLanguage) {
    const preferredLang = parseAcceptLanguage(acceptLanguage);
    if (preferredLang && isValidUiLanguage(preferredLang)) {
      return preferredLang as UiLanguage;
    }
  }
  
  // 4. Default
  return 'en';
}

/**
 * Parse Accept-Language header to get the most preferred language
 * 
 * @param header - Accept-Language header value
 * @returns The most preferred language code (2-letter)
 */
function parseAcceptLanguage(header: string): string | null {
  const languages = header.split(',').map(lang => {
    const [code, qValue] = lang.trim().split(';q=');
    const quality = qValue ? parseFloat(qValue) : 1.0;
    return { code: code.split('-')[0].toLowerCase(), quality };
  });
  
  languages.sort((a, b) => b.quality - a.quality);
  
  return languages.length > 0 ? languages[0].code : null;
}

/**
 * Check if a language code is valid for UI
 * 
 * @param lang - Language code to check
 * @returns True if valid
 */
export function isValidUiLanguage(lang: string): boolean {
  return ['en', 'fr', 'de', 'it', 'es'].includes(lang);
}

/**
 * Check if a language code is valid for content
 * Same as UI languages for Standard Garden
 * 
 * @param lang - Language code to check
 * @returns True if valid
 */
export function isValidContentLanguage(lang: string): boolean {
  return isValidUiLanguage(lang);
}

/**
 * Get language name in its native form
 * 
 * @param lang - Language code
 * @returns Native language name
 */
export function getLanguageName(lang: UiLanguage): string {
  const names: Record<UiLanguage, string> = {
    en: 'English',
    fr: 'Français',
    de: 'Deutsch',
    it: 'Italiano',
    es: 'Español',
  };
  return names[lang] || lang;
}

/**
 * Get all supported UI languages
 * 
 * @returns Array of language objects
 */
export function getSupportedLanguages() {
  return [
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'Français' },
    { code: 'de', name: 'Deutsch' },
    { code: 'it', name: 'Italiano' },
    { code: 'es', name: 'Español' },
  ];
}
