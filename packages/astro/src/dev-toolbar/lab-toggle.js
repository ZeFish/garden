import { defineToolbarApp } from "astro/toolbar";

export default defineToolbarApp({
  init(canvas, app) {
    app.onToggled(({ state }) => {
      if (state) {
        if (window.StandardLab) {
          window.StandardLab.openQuick();
        } else {
          console.warn("[Standard Lab] Instance not found on window.");
        }
        // Toggle back off since this is a momentary action, not a persistent state
        app.toggleState({ state: false });
      }
    });
  },
});
