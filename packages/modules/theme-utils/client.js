/**
 * Theme Switcher Client
 * Provides global theme switching functionality
 */

/**
 * Initialize global theme switcher
 * Listens for clicks on elements with data-theme attribute
 * Applies theme to document root and persists to localStorage
 *
 * @param {Object} options
 * @param {string} options.storageKey - localStorage key (default: "stnd-theme-global")
 * @param {string} options.defaultTheme - fallback theme (default: "garden")
 * @param {string} options.selector - button selector (default: "button[data-theme]")
 */
export function initThemeSwitcher(options = {}) {
  const {
    storageKey = "stnd-theme-global",
    defaultTheme = document.documentElement.getAttribute("data-theme") || "garden",
    selector = "button[data-theme]",
  } = options;

  console.log("[theme-utils] Initializing theme switcher");
  console.log("[theme-utils] Default theme from HTML:", defaultTheme);

  // Restore persisted theme on page load, but only if it's different from the default
  const savedTheme = localStorage.getItem(storageKey);
  const themeToApply = savedTheme || defaultTheme;
  console.log("[theme-utils] Saved theme in storage:", savedTheme);
  console.log("[theme-utils] Applying theme:", themeToApply);
  applyTheme(themeToApply);

  // Listen for theme switcher button clicks
  document.addEventListener("click", (e) => {
    const target = e.target;
    const btn = target.closest(selector);

    if (!btn) return;

    const themeName = btn.getAttribute("data-theme");
    if (themeName) {
      console.log("[theme-utils] Switching to theme:", themeName);
      applyTheme(themeName);
      // Only persist if different from default (don't clutter storage with defaults)
      if (themeName !== defaultTheme) {
        localStorage.setItem(storageKey, themeName);
      } else {
        localStorage.removeItem(storageKey);
      }
    }
  });
}

/**
 * Apply theme to document root
 * @param {string} themeName
 */
function applyTheme(themeName) {
  document.documentElement.setAttribute("data-theme", themeName);
}

/**
 * Programmatically set the current theme
 * @param {string} themeName
 * @param {string} storageKey
 */
export function setTheme(themeName, storageKey = "stnd-theme-global") {
  applyTheme(themeName);
  localStorage.setItem(storageKey, themeName);
}

/**
 * Get the currently applied theme
 * @param {string} storageKey
 * @returns {string}
 */
export function getCurrentTheme(storageKey = "stnd-theme-global") {
  return localStorage.getItem(storageKey) || "garden";
}
