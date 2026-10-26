import { defineToolbarApp } from "astro/toolbar";

/**
 * Resilient Workshop toggle
 *
 * Behavior:
 * - If `window.StandardWorkshop` is present, open the quick panel immediately.
 * - Otherwise, attempt a dynamic import of the workshop client (best-effort),
 *   and wait briefly for the global to become available before opening.
 * - Always toggle the toolbar state back off (momentary action).
 */
function waitForStandardWorkshop(timeout = 3000, interval = 100) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      if (window.StandardWorkshop) return resolve(window.StandardWorkshop);
      if (Date.now() - start >= timeout)
        return reject(new Error("StandardWorkshop not available within timeout"));
      setTimeout(check, interval);
    };
    check();
  });
}

export default defineToolbarApp({
  init(canvas, app) {
    // Poller handle (fallback if StandardWorkshop doesn't emit events)
    let stateWatcher = null;
    // When toggles are triggered programmatically we should suppress
    // the onToggled handler to avoid re-entrancy loops.
    let suppressToggleHandler = false;

    function startPoller() {
      if (stateWatcher) return;
      // Skip the first sample to avoid a race with initialization events
      let grace = true;
      stateWatcher = setInterval(() => {
        if (!window.StandardWorkshop) return;
        if (grace) {
          // Give the client a moment to initialize and emit its state event
          grace = false;
          return;
        }
        if (window.StandardWorkshop.state === "dormant") {
          clearInterval(stateWatcher);
          stateWatcher = null;
          // Ensure programmatic toggle doesn't re-enter the handler
          suppressToggleHandler = true;
          app.toggleState({ state: false });
          setTimeout(() => (suppressToggleHandler = false), 0);
        } else {
          // Keep toolbar toggled while workshop is open
          suppressToggleHandler = true;
          app.toggleState({ state: true });
          setTimeout(() => (suppressToggleHandler = false), 0);
        }
      }, 250);
    }

    function clearPoller() {
      if (stateWatcher) {
        clearInterval(stateWatcher);
        stateWatcher = null;
      }
    }

    // Listen for StandardWorkshop state events (if the client emits them)
    const globalStateListener = (e) => {
      const s = e?.detail?.state;
      if (s === "dormant") {
        clearPoller();
        // Suppress the onToggled handler while we programmatically toggle the button
        suppressToggleHandler = true;
        app.toggleState({ state: false });
        setTimeout(() => (suppressToggleHandler = false), 0);
      } else if (s === "quick" || s === "full") {
        // Suppress the onToggled handler while we programmatically toggle the button
        suppressToggleHandler = true;
        app.toggleState({ state: true });
        setTimeout(() => (suppressToggleHandler = false), 0);
        startPoller();
      }
    };
    window.addEventListener("standardlab:state", globalStateListener);

    // Initial sync: if the workshop is already open, reflect that in the toolbar
    if (
      window.StandardWorkshop &&
      window.StandardWorkshop.state &&
      window.StandardWorkshop.state !== "dormant"
    ) {
      app.toggleState({ state: true });
      startPoller();
    }

    app.onToggled(({ state }) => {
      // If this toggle came from our own programmatic updates, ignore it
      if (suppressToggleHandler) return;
      if (state) {
        (async () => {
          try {
            // The Svelte Workshop island (<Workshop client:load />) provides
            // window.StandardWorkshop automatically. If it hasn't hydrated
            // yet, wait briefly for it.
            if (
              !window.StandardWorkshop ||
              typeof window.StandardWorkshop.openQuick !== "function"
            ) {
              await waitForStandardWorkshop(3000, 100);
            }

            if (
              window.StandardWorkshop &&
              typeof window.StandardWorkshop.openQuick === "function"
            ) {
              window.StandardWorkshop.openQuick();
            } else {
              console.warn(
                "[Standard Workshop] Instance not available. Ensure <Workshop client:load /> is mounted.",
              );
              suppressToggleHandler = true;
              app.toggleState({ state: false });
              setTimeout(() => (suppressToggleHandler = false), 0);
              return;
            }

            // Ensure we keep the toolbar toggled while the workshop is open
            startPoller();
          } catch (err) {
            console.warn("[Standard Workshop] Error while trying to open:", err);
            suppressToggleHandler = true;
            app.toggleState({ state: false });
            setTimeout(() => (suppressToggleHandler = false), 0);
          }
        })();
      } else {
        // User toggled the toolbar off -> close the workshop (if open) and stop syncing
        if (
          window.StandardWorkshop &&
          typeof window.StandardWorkshop.close === "function" &&
          window.StandardWorkshop.state !== "dormant"
        ) {
          try {
            window.StandardWorkshop.close();
          } catch (err) {
            console.warn("[Standard Workshop] Error while trying to close:", err);
          }
        }
        clearPoller();
      }
    });
  },
});
