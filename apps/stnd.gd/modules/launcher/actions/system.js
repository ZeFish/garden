/**
 * System actions bundle for Launcher
 * Garden-specific system commands (logout is handled by @stnd/account).
 */

import { navigate } from "astro:transitions/client";
import Author from "@modules/core/models/Author";
import Log from "@stnd/log";
const log = Log({ scope: "LauncherSystem" });

const systemActions = [
  {
    trigger: "::profile",
    meta: {
      title: "My Profile",
      desc: "View your public profile page",
      icon: "ph:user-circle",
    },
    action: async () => {
      try {
        const { actions } = await import("astro:actions");
        const result = await actions.getCurrentUser();
        const user = result.data;

        if (user && user.username) {
          const profilePath = Author.constructProfileUrl(user.username);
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
];

export default systemActions;
