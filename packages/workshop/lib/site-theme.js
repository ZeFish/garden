/**
 * The site-wide theme choice, as the rest of the framework stores it.
 *
 * The Workshop's theme preset is not just a preview: it writes the same cookie and
 * localStorage entries the theme system reads, so the choice survives a reload. Those
 * names belong to the theme system (see @stnd/modules/themes, theme-utils); they live
 * here, in one place, so the panel never spells them out.
 */

const COOKIE = "stnd_theme";
const LOCAL_KEY = "std_theme";
const GLOBAL_KEY = "stnd-theme-global";
const PREFS_COOKIE = "std_prefs";

/** Apply a theme id to <html> and remember it ("" = no theme). */
export function setSiteTheme(theme) {
  const root = document.documentElement;
  if (theme) root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
  try {
    if (theme) {
      document.cookie = `${COOKIE}=${encodeURIComponent(theme)}; Path=/; Max-Age=31536000; SameSite=Lax`;
      localStorage.setItem(LOCAL_KEY, theme);
    } else {
      document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
      localStorage.removeItem(LOCAL_KEY);
    }
  } catch {}
}

/** Forget every stored theme/colour preference, and the server-side colour mode. */
export async function resetSiteTheme() {
  const root = document.documentElement;
  root.removeAttribute("data-theme");
  root.removeAttribute("data-color-mode");
  try {
    localStorage.removeItem(GLOBAL_KEY);
    document.cookie = `${PREFS_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
  } catch {}
  // Reset the server-side preference so a reload does not re-apply it.
  try {
    const { actions } = await import("astro:actions");
    await actions.updatePreferences({ colorMode: "auto" });
  } catch {}
}
