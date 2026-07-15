/**
 * 📝 Note Module
 *
 * Note viewing and rendering:
 *   - Routes: Dynamic note viewer ([...slug])
 *   - Components: Press (render), TOC (scroll spy), metadata, backlinks, related, card
 */
export default {
  id: "note",
  name: "Note",
  description: "Note viewing and rendering — dynamic routes, components for content display.",
  scripts: ["./client/note-route-actions.ts"],
  routes: [
    { path: "/[...slug]", entrypoint: "routes/[...slug].astro" },
  ],
};
