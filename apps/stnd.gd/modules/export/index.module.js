/**
 * EXPORT MODULE (Unified)
 *
 * Capabilities:
 * - Download current note as .md/.txt via injected routes (/[...slug]/md, .md, .txt)
 * - Download current note as standalone offline .html via /[...slug].html or /[...slug]/html
 * - Export full garden as an offline HTML website ZIP via /api/export/garden-html
 * - Export current note with attachments (ZIP)
 * - Export entire garden (all notes + attachments) for signed-in user (ZIP)
 *
 * Commands (see ./actions/export.js):
 * - ::export                  → export current note (markdown)
 * - ::export-html             → export current note (standalone offline HTML)
 * - ::export-with-attachments → export current note with attachments (zip)
 * - ::export-my-garden        → export all notes for signed-in user (zip)
 * - ::export-garden-html      → export entire garden as an offline HTML website (zip)
 */

export default {
  id: "export",
  name: "Exports",
  description:
    "Export notes and gardens as Markdown, standalone offline HTML, or ZIP archives.",

  // ROUTES: markdown & standalone HTML download endpoints
  routes: [
    { path: "/[...slug]/md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].txt", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug]/html", entrypoint: "./routes/html-endpoint.js" },
    { path: "/[...slug].html", entrypoint: "./routes/html-endpoint.js" },
    { path: "/api/export/garden-html", entrypoint: "./routes/garden-html-endpoint.js" },
  ],

  // RUNTIME: Launcher commands. The engine reads hooks (→ virtual:stnd/components),
  // not a top-level `launcher:` key; commands live in an action-file bundle.
  hooks: {
    "launcher:action": [
      { action: "./actions/export.js", meta: { label: "Export" } },
    ],
  },
};
