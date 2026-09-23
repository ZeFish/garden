/**
 * Graft Toolbar Module
 *
 * Provides the global selection toolbar that shows graft-enabled folio actions.
 */
export default {
  id: "graft",
  name: "Graft Toolbar",
  description: "Global floating toolbar for graft-enabled folios (Layer 4)",
  status: "enabled",

  hooks: {
    "stnd:client": [
      {
        ui: "./GraftToolbar.svelte",
        meta: {
          "client:load": true,
          // The toolbar's only producer today is graft-cite's "Quote Selection"
          // action — gating the shell hides that with it, for free, without
          // touching GraftToolbar's own graft:action filtering.
          scope: "garden",
        },
      },
    ],
  },
};
