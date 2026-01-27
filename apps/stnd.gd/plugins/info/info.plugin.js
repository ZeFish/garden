/**
 * INFO SPORE (The Colophon)
 *
 * Displays note metadata in a Swiss-styled compass view.
 * Shows word count, reading time, license, and typeface.
 *
 * Philosophy: Metadata shouldn't clutter the reading experience.
 * Instead, it's accessible on demand through the compass system.
 *
 * Command: ::info
 */


import Log from "@stnd/log";

export default {
  id: "info",
  name: "The Colophon",
  description: "Note metadata and production details in a Swiss-styled view.",

  components: {
    "compass:view": [
      {
        trigger: "::info",
        component: "./InfoView.svelte",
        meta: {
          title: "The Colophon",
          desc: "Note metadata and production details",
          icon: "ph:info",
          size: { width: "standard", height: "auto" },
          context: "note",
        },
      },
    ],
  },

  compass: {
    label: "View Note Info",
    icon: "ph:info",
    trigger: (q) => {
      const normalized = (q ?? "").trim().toLowerCase();

      if (normalized === "::info") return true;

      const isColophon =
        normalized === "colophon" || normalized.startsWith("colophon ");
      const isMetadata =
        normalized === "metadata" || normalized.startsWith("metadata ");

      return isColophon || isMetadata;
    },
    action: async () => {
      try {
        const { compassView } = await import("@compass/compass");
        compassView("::info");
      } catch (err) {
        if (typeof window !== "undefined") {
          window.toast("Info view unavailable", "error");
        }
      }
    },
  },
};
