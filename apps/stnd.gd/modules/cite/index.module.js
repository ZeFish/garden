/**
 * Cite & Selection Module
 *
 * Provides the floating text-selection toolbar (`SelectionToolbar.svelte`,
 * extensible via `hooks["selection:action"]`) and the citation workflows:
 * - `::cite` launcher command (creates a new note citing the current note)
 * - `Quote Selection` toolbar button (creates a new note quoting the highlighted text)
 */
export default {
  id: "cite",
  name: "Cite & Selection",
  description:
    "Floating text-selection toolbar and citation workflows (::cite, Quote Selection).",
  status: "enabled",

  hooks: {
    "stnd:client": [
      {
        ui: "./SelectionToolbar.svelte",
        meta: {
          "client:load": true,
          scope: "garden",
        },
      },
    ],
    "launcher:action": [
      { action: "./actions/cite.js", meta: { label: "Cite" } },
    ],
    "selection:action": [
      {
        action: "./actions/quote.js",
        meta: { label: "Quote Selection", icon: "ph:quotes" },
      },
    ],
  },
};
