/**
 * Workshop Module Manifest
 *
 * The design workshop: live token editing, themes, debug overlays.
 *
 * Development only (`environment: "dev"`): a production site ships none of it. A site that
 * wants the Workshop in production — stnd.build does, it is the design system's own
 * showroom — opts in by importing the launcher itself:
 *
 *     import "@stnd/workshop/launcher";
 *
 * The launcher is ~1 KB; the panel (Svelte, component, styles) loads on first use.
 */
export default {
  id: "stnd-workshop",
  name: "Stnd :: Workshop",
  description: "The design workshop: a lazily loaded panel to edit tokens, themes and debug overlays.",
  environment: "dev",
  scripts: ["@stnd/workshop/launcher"],

  hooks: {
    "launcher:action": [
      {
        action: "./actions/workshop.js",
        meta: { label: "Design Workshop" },
      },
    ],
  },
};
