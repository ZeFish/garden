import { defineToolbarApp } from "astro/toolbar";
import { isDebugLayerOn, onDebugLayer, restoreDebugLayer, setDebugLayer } from "@stnd/workshop/debug";

/**
 * Layout debug layer toggle for the Astro dev toolbar. The switch itself, its memory and its
 * announcements live in @stnd/workshop/debug, shared with the Workshop and `::debug`.
 */
export default defineToolbarApp({
  init(_canvas, app) {
    // The button and the layer change each other; this flag keeps one update from bouncing back.
    let syncing = false;
    const setButton = (on) => {
      syncing = true;
      app.toggleState({ state: on });
      setTimeout(() => (syncing = false), 0);
    };

    if (restoreDebugLayer()) setButton(true);
    onDebugLayer(setButton); // the Workshop (or ::debug) flipped it

    app.onToggled(({ state }) => {
      if (!syncing && state !== isDebugLayerOn()) setDebugLayer(state);
    });
  },
});
