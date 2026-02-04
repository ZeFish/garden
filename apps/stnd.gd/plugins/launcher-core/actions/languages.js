/**
 * Language actions bundle for Launcher
 * Provides UI language switching commands as spore-owned actions.
 */

import {
  getSupportedLanguages,
  getLanguageName,
} from "@stnd/utils/i18n.js";

const languages = getSupportedLanguages();

const languageActions = languages.map(({ code, name }) => {
  const label = name || getLanguageName(code) || code;
  return {
    trigger: `::lang-${code}`,
    meta: {
      title: `${label}`,
      desc: `Switch interface to ${label}`,
      icon: "ph:translate",
    },
    action: () => {
      // Set cookie for server-side rendering (1 year expiry)
      document.cookie = `standard-ui-lang=${code}; Path=/; Max-Age=31536000; SameSite=Lax`;

      // Also set localStorage for client-side fallback
      localStorage.setItem("standard-ui-lang", code);

      // Update HTML lang attribute immediately
      document.documentElement.setAttribute("lang", code);

      // Toast notification (via event bus)
      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: {
            message: `Interface language changed to ${label}`,
            type: "success",
            duration: 3000,
          },
        }),
      );

      // Reload to apply translations
      setTimeout(() => {
        window.location.reload();
      }, 500);
    },
  };
});

const summaryAction = {
  trigger: "::language",
  meta: {
    title: "Change Language",
    desc: "Switch interface language (en, fr, de, it, es)",
    icon: "ph:translate",
  },
  action: () => {
    const langList = languages.map((l) => `::lang-${l.code}`).join(", ");
    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: `Available languages: ${langList}`,
          type: "info",
          duration: 5000,
        },
      }),
    );
  },
};

export default [...languageActions, summaryAction];
