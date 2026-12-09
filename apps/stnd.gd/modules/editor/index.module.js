/**
 * ✏️ Editor Module
 *
 * Complete writing and editing environment:
 *   - Writer.astro — Main editor interface with inline design controls
 *   - Routes: /writer/[...slug] for editor pages
 *   - Its own image upload (`uploadImage`, actions.ts)
 */
export default {
  id: "editor",
  name: "Editor",
  description: "Writing and editing environment — editor interface and routes.",
  // A personal domain is a publication, not the app: /writer has no reason
  // to answer there. apps/stnd.gd/modules/core/models/middleware.ts reads
  // this and 404s the route on every domain but the commons.
  filter: { domain: "standard.garden" },
  aliases: {
    "@editor": ".",
  },
  hooks: {
    // The landing page's writer: core's index opens the zone, the editor fills it.
    "core:home-writer": ["./layouts/Writer.astro"],
  },
  // uploadImage: pasting or dropping an image into a note.
  actions: "./actions.ts",
  routes: [
    {
      path: "/writer/[...slug]",
      entrypoint: "routes/[...slug].astro",
    },
  ],
};
