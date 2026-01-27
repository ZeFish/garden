/**
 * Graft Toolbar Plugin
 *
 * Provides the global selection toolbar that shows graft-enabled plugin actions.
 */
export default {
  id: "graft",
  name: "Graft Toolbar",
  description: "Global floating toolbar for graft-enabled plugins (Layer 4)",
  status: "enabled",

  components: {
    "backpack": [
      {
        component: "./GraftToolbar.svelte",
        meta: {
          "client:load": true
        }
      }
    ]
  },
};
