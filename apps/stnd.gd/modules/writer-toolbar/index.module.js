/**
 * EDITOR TOOLBAR MODULE
 *
 * Exposes design controls as an extension for the editor toolbar slot.
 * UI declared under the "editor-toolbar" zone and rendered
 * via the Hook mechanism.
 *
 * UI expected in this module folder:
 * - ./DesignControls.astro (implements ratio/measure/color/font controls)
 */
export default {
  id: "writer-toolbar",
  name: "Writer Toolbar Controls",
  description: "Design controls for the editor toolbar.",

  hooks: {
    "editor-toolbar": [
      {
        ui: "./DesignControls.astro",
        meta: {
          label: "Design Controls",
        },
      },
    ],
  },
};
