/**
 * ✏️ Editor Module
 *
 * Complete writing and editing environment:
 *   - Writer.astro — Main editor interface
 *   - GlobalDropZone.svelte — Drag & drop file upload
 *   - DesignControls.astro — Toolbar design controls (ratio, measure, color, font)
 *   - Routes: /writer/[...slug] for editor pages
 *   - Image uploads via upload-system module actions
 */
export default {
  id: "editor",
  name: "Editor",
  description: "Writing and editing environment — editor interface, upload system, design controls.",
  aliases: {
    "@editor": ".",
  },
  routes: [
    {
      path: "/writer/[...slug]",
      entrypoint: "routes/[...slug].astro",
    },
  ],
  hooks: {
    "stnd:client": [
      {
        ui: "./ui/GlobalDropZone.svelte",
        meta: {
          "client:load": true,
          // Uploading belongs to running the app, not reading a publication —
          // see apps/stnd.gd/modules/core/layouts/Base.astro for what sets this.
          // Note: this only gates the global drop-zone overlay, not the
          // /writer route itself — direct navigation there is unaffected.
          scope: "garden",
        },
      },
    ],
    "editor-toolbar": [
      {
        ui: "./layouts/DesignControls.astro",
        meta: {
          label: "Design Controls",
        },
      },
    ],
  },
};
