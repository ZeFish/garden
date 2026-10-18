/**
 * Lab Module Manifest
 *
 * Live CSS token inspector and design debug tools.
 * Registered as a Gold Standard module — every @stnd site ships with this.
 *
 * Zone: stnd:client (hydrated Svelte component, needs client-side interactivity)
 */
export default {
  id: "stnd-lab",
  name: "Stnd :: Lab",
  description: "Loads the StandardLab bundle for inspector/debug tools.",
  scripts: ["@stnd/lab"],

  hooks: {
    "stnd:client": [
      {
        ui: "@stnd/lab/Lab.svelte",
        meta: {
          "client:load": true,
        },
      },
    ],
    "launcher:action": [
      {
        action: "./actions/lab.js",
        meta: { label: "Design Lab" },
      },
    ],
  },
};
