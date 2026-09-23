/**
 * EXPORT MODULE (Unified)
 *
 * Capabilities:
 * - Download current note as .md/.txt via injected routes (/[...slug]/md, .md, .txt)
 * - Export current note with attachments (ZIP)
 * - Export entire garden (all notes + attachments) for signed-in user (ZIP)
 *
 * Commands (see ./actions/export.js):
 * - ::export                  → export current note (markdown)
 * - ::export-with-attachments → export current note with attachments (zip)
 * - ::export-my-garden        → export all notes for signed-in user (zip)
 */

export default {
  id: "export",
  name: "Exports",
  description: "Export notes as markdown or ZIP with attachments.",

  // ROUTES: markdown download endpoints (suffix + extensions)
  routes: [
    { path: "/[...slug]/md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].txt", entrypoint: "./routes/md-endpoint.js" },
  ],

  // RUNTIME: Launcher commands. The engine reads hooks (→ virtual:stnd/components),
  // not a top-level `launcher:` key; commands live in an action-file bundle.
  hooks: {
    "launcher:action": [
      { action: "./actions/export.js", meta: { label: "Export" } },
    ],
  },
};
