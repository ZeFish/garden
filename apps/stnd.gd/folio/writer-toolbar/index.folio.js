/**
 * EDITOR TOOLBAR SPORE
 *
 * Exposes design controls as an extension for the editor toolbar slot.
 * Components are declared under the "editor-toolbar" zone and rendered
 * via the StandardPlugin mechanism.
 *
 * Components expected in this spore folder:
 * - ./DesignControls.astro (implements ratio/measure/color/font controls)
 */
export default {
  id: "writer-toolbar",
  name: "Writer Toolbar Controls",
  description: "Design controls for the editor toolbar.",

  components: {
    "editor-toolbar": [
      {
        component: "./DesignControls.astro",
        meta: {
          label: "Design Controls",
        },
      },
    ],
  },
};
