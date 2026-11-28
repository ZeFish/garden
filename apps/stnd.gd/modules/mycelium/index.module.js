/**
 * Mycelium Module — Network discovery for the garden.
 *
 * Route:
 *   /mycelium — public notes feed with client-side filtering/load-more.
 *
 * The Mycelium *engine* (embeddings, backlinks, graft generation) stays in
 * `modules/core/models/Mycelium.ts` — Note.ts depends on it for every
 * save/update, so it belongs to the spine, not this vertical. This module
 * only owns the page, its UI, and the `getMycelium` feed action.
 */
export default {
  id: "mycelium",
  name: "Mycelium",
  description: "Network discovery page — browse public notes across the garden.",
  actions: "./actions.ts",
  routes: [{ path: "/mycelium", entrypoint: "routes/mycelium.astro" }],
  hooks: {
    "selection:action": [
      {
        action: "./actions/searchSelection.js",
        meta: { label: "Search Mycelium", icon: "ph:magnifying-glass" },
      },
    ],
  },
};
