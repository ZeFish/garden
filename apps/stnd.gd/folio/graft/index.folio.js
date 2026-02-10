/**
 * Graft Toolbar Folio
 *
 * Provides the global selection toolbar that shows graft-enabled folio actions.
 */
export default {
  id: "graft",
  name: "Graft Toolbar",
  description: "Global floating toolbar for graft-enabled folios (Layer 4)",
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
