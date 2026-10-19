/**
 * 📽️ Slides Module
 *
 * Interactive presentation deck viewer for notes with `type: slide`, `type: slides`,
 * or `type: presentation`.
 *
 * Hooks into the `note:render` pipeline to replace the standard continuous reading
 * view with an interactive, responsive slide deck.
 */
export default {
  id: "slides",
  name: "Slides Module",
  description: "Interactive presentation deck for notes with type: slide or type: presentation.",
  styles: ["./styles.css"],
  hooks: {
    "note:render": [{ action: "./server/slides-hook.ts", server: true }],
  },
};
