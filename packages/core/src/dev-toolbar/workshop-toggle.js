import { defineToolbarApp } from "astro/toolbar";
import { COMMANDS, currentState, onState, sendCommand } from "@stnd/workshop/protocol";

/**
 * Workshop toggle for the Astro dev toolbar.
 *
 * Sends commands, never touches the panel: the launcher loads it on the first command.
 * The button mirrors the panel's state through the workshop:state event.
 */
export default defineToolbarApp({
  init(_canvas, app) {
    // The toolbar toggle and the panel change each other; this flag keeps one
    // update from bouncing back as another.
    let syncing = false;
    const setButton = (state) => {
      syncing = true;
      app.toggleState({ state });
      setTimeout(() => (syncing = false), 0);
    };

    if (currentState() === "open") setButton(true);
    onState(({ state }) => setButton(state === "open"));

    app.onToggled(({ state }) => {
      if (syncing) return;
      sendCommand(state ? COMMANDS.open : COMMANDS.close);
    });
  },
});
