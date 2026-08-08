/**
 * System actions bundle for Launcher
 * Garden-specific system commands (logout is handled by @stnd/account).
 */

import { navigate } from "astro:transitions/client";
import Log from "@stnd/log";
const log = Log({ scope: "LauncherSystem" });

const systemActions = [
  {
    trigger: "::profile",
    meta: {
      title: "My Profile",
      desc: "View your public profile page",
      icon: "ph:user-circle",
      context: "garden",
    },
    action: async () => {
      try {
        const { actions } = await import("astro:actions");
        const result = await actions.getCurrentUser();
        const user = result.data;

        if (user && user.username) {
          // Same-page client-side nav to the CURRENT user's own profile —
          // stays relative so it doesn't force a cross-origin full reload.
          const profilePath = `/@${user.username.replace("@", "")}`;
          navigate(profilePath);
        } else {
          log.info("No username found. Please set a username first.");
          window.toast("Please set a username first", "error");
        }
      } catch (err) {
        log.error("Failed to get user profile:", err);
        window.toast("Failed to load profile", "error");
      }
    },
  },
  {
    trigger: "::reset",
    meta: {
      title: "Reset Preferences",
      desc: "Reset theme and color mode to system defaults",
      icon: "ph:arrow-counter-clockwise",
      context: "garden",
    },
    action: async () => {
      // Clear preferences cookie
      document.cookie = "std_prefs=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;";
      
      try {
        const { actions } = await import("astro:actions");
        await actions.updatePreferences({
          theme: "",
          colorMode: "auto",
          uiLanguage: "en"
        });
      } catch (err) {
        // Logged out or failed, cookie clearing is enough for visitor reset
      }

      log.info("Visitor preferences cleared");
      if (window.toast) {
        window.toast("Preferences reset successfully", "success");
      }
      
      // Reload page to apply defaults
      setTimeout(() => {
        window.location.reload();
      }, 500);
    },
  },
];

export default systemActions;
