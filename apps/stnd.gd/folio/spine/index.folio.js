/**
 * 🦴 The Spine — Foundation Folio
 *
 * The spine is the binding of the book. It holds together:
 *   - Domain models (Root, Visitor, Author, Note, Garden)
 *   - Core layouts (Base, Forest, Header, Footer)
 *   - Shared components (Logo, stones)
 *   - Client-side boot and URL utilities
 *
 * Every other folio depends on the spine. The spine depends on nothing
 * except @stnd/* packages. This is the architectural backbone —
 * remove it and the whole publication falls apart.
 *
 * Merges the former "core" and "models" foundation folios into one
 * cohesive unit, because the binding and the pages it holds are
 * inseparable.
 */
export default {
  id: "spine",
  name: "Spine",
  description:
    "Foundation folio — domain models, core layouts, client boot. The binding that holds all folios together.",

  aliases: {
    "@spine": ".",
  },

  middleware: [{ entrypoint: "./models/middleware.ts", order: -100 }],
  actions: "./models/actions.ts",
};
