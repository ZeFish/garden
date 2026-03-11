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
