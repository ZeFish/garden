/**
 * System actions bundle for Launcher
 * Provides profile and logout actions as spore-owned commands.
 */

import { navigate } from "astro:transitions/client";
import Author from "@modules/root/models/Author";
import { visitorStore } from "@modules/root/models/Visitor";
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
  {
    trigger: "::logout",
    meta: {
      title: "Logout",
      desc: "End your session and log out",
      icon: "ph:sign-out",
    },
    action: async () => {
      try {
        const { actions } = await import("astro:actions");

        await actions.logout();

        visitorStore.set(null);

        if (typeof localStorage !== "undefined") {
          localStorage.removeItem("std_session");
        }

        document.cookie = "std_session=; Path=/; Max-Age=0";

        window.toast("Logged out successfully", "success");
        window.location.href = "/";
      } catch (err) {
        log.error("Logout failed:", err);
        window.toast("Failed to logout", "error");
      }
    },
  },
];

export default systemActions;
