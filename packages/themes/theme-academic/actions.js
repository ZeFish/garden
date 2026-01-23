/**
 * Academic Theme - Compass Action
 *
 * Registers a single Compass action (trigger: ::theme-academic) that:
 *  - applies the Academic theme immediately via <html data-theme="academic">
 *  - persists the preference by calling PUT /api/user/preferences
 *
 * Rationale:
 *  - Themes should own their own Compass action. This keeps theme logic
 *    encapsulated inside the theme spore and avoids a centralized theme bundle.
 */

import Log from "@stnd/log";
import { saveVisitorPreferences } from "../../garden/Visitor";

const log = Log({ scope: "CompassThemeAcademic" });

const academicAction = {
  trigger: "::theme-academic",
  meta: {
    title: "Academic Theme",
    desc: "Scholarly temperament optimized for extended reading and reference.",
    icon: "ph:palette",
  },
  action: async () => {
    // Apply locally for instant feedback (guard for server-side environments)
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", "academic");
    } else {
      log.info("No DOM available to apply theme locally (server environment)");
    }

    const saved = await saveVisitorPreferences({ theme: "academic" });

    if (saved) {
      log.info("Switched to Academic theme");
      window.toast("Theme applied", "success");
    } else {
      window.toast("Theme changed locally but not saved", "warning");
    }
  },
};

export default [academicAction];
