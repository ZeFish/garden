/**
 * Workshop Module Manifest
 *
 * Live CSS token inspector and design debug tools.
 * Registered as a Gold Standard module — every @stnd site ships with this.
 *
 * Zone: stnd:client (hydrated Svelte component, needs client-side interactivity)
 */
export default {
  id: "stnd-workshop",
  name: "Stnd :: Workshop",
  description: "Loads the StandardWorkshop bundle for inspector/debug tools.",
  scripts: ["@stnd/workshop"],

  hooks: {
    "stnd:client": [
      {
        ui: "@stnd/workshop/Workshop.svelte",
        meta: {
          "client:load": true,
        },
      },
    ],
    "launcher:action": [
      {
        action: "./actions/workshop.js",
        meta: { label: "Design Workshop" },
      },
    ],
  },
};
