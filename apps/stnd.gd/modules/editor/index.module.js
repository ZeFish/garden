/**
 * ✏️ Editor Module
 *
 * Complete writing and editing environment:
 *   - Writer.astro — Main editor interface with inline design controls
 *   - Routes: /writer/[...slug] for editor pages
 *   - Image uploads via upload-system module actions
 */
export default {
  id: "editor",
  name: "Editor",
  description: "Writing and editing environment — editor interface and routes.",
  // A personal domain is a publication, not the app: /writer has no reason
  // to answer there. Hiding the drop-zone overlay (see `scope: "garden"`
  // below) only hid a button — the URL itself still worked. This is the
  // route-level half: apps/stnd.gd/modules/core/models/middleware.ts reads
  // this and 404s the route on every domain but the commons.
  filter: { domain: "standard.garden" },
  aliases: {
    "@editor": ".",
  },
  hooks: {
    // The landing page's writer: core's index opens the zone, the editor fills it.
    "core:home-writer": ["./layouts/Writer.astro"],
  },
  routes: [
    {
      path: "/writer/[...slug]",
      entrypoint: "routes/[...slug].astro",
    },
  ],
};
