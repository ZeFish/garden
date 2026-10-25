import Log from "@stnd/log";
import { saveVisitorPreferences } from "../../garden/Visitor";

const log = Log({ scope: "CompassThemeUntitled" });

const untitledAction = {
  trigger: "::theme-untitled",
  meta: {
    title: "Untitled Theme",
    desc: "Switch to the Untitled temperament (gallery, golden ratio, quiet)",
    icon: "palette",
  },
  action: async () => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", "untitled");
    } else {
      log.info("No DOM available to apply theme locally (server environment)");
    }

    const saved = await saveVisitorPreferences({ theme: "untitled" });

    if (saved) {
      log.info("Switched to Untitled theme");
      window.toast("Theme applied", "success");
    } else {
      window.toast("Theme changed locally but not saved", "warning");
    }
  },
};

export default [untitledAction];
