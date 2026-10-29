/**
 * Color mode actions bundle for Launcher
 * Provides light/dark/auto color mode commands as spore-owned actions.
 *
 * NOTE: To activate these actions add an entry to `compass-core-actions.spore.js`:
 * { action: "./actions/colormodes.js", meta: { label: "Color Modes" } }
 */

import Log from "@stnd/log";
import { setMode } from "@stnd/ui/color-mode.js";
const log = Log({ scope: "LauncherColorModes" });

async function savePreference(payload, fallbackMessage) {
  try {
    const { actions } = await import("astro:actions");
    const { error } = await actions.updatePreferences(payload);

    if (error) {
      throw new Error(error.message || "Failed to save preference");
    }
    return true;
  } catch (error) {
    log.warn("Failed to save preference:", error);
    if (fallbackMessage) {
      window.toast(fallbackMessage, "warning");
    }
    return false;
  }
}

const colorModeActions = [
  {
    trigger: "::light",
    meta: {
      title: "Light Mode",
      desc: "Force light color scheme",
      icon: "ph:sun",
    },
    action: async () => {
      setMode("light", { storage: "none" }); // the account keeps the choice (below)
      const saved = await savePreference(
        { colorMode: "light" },
        "Color mode changed locally but not saved",
      );
      if (saved) {
        log.info("Switched to light mode");
      }
    },
  },

  {
    trigger: "::dark",
    meta: {
      title: "Dark Mode",
      desc: "Force dark color scheme",
      icon: "ph:moon",
    },
    action: async () => {
      setMode("dark", { storage: "none" });
      const saved = await savePreference(
        { colorMode: "dark" },
        "Color mode changed locally but not saved",
      );
      if (saved) {
        log.info("Switched to dark mode");
      }
    },
  },

  {
    trigger: "::auto",
    meta: {
      title: "Auto Mode",
      desc: "Follow system color scheme preference",
      icon: "ph:circle-half",
    },
    action: async () => {
      setMode("auto", { storage: "none" });
      const saved = await savePreference(
        { colorMode: "auto" },
        "Color mode changed locally but not saved",
      );
      if (saved) {
        log.info("Switched to auto mode (system preference)");
      }
    },
  },
];

export default colorModeActions;
