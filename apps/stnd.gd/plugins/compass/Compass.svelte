<script>
  /**
   * Temporary shim: `Compass.svelte`
   *
   * Purpose:
   * - Provide a short-term compatibility layer so old imports of `@compass/Compass.svelte`
   *   continue to work while the codebase migrates to `Launcher`.
   * - Delegate rendering and behavior to the new `Launcher` component.
   * - Translate legacy attributes/events (`data-compass-*`, `toggle-compass`, `open-view`, `execute-command`)
   *   into the new `launcher` equivalents.
   *
   * Notes:
   * - This is intentionally tiny and transitional. Remove once all references use Launcher directly.
   */

  import { onMount } from "svelte";
  import Launcher from "@launcher/Launcher.svelte";
  import { launcherToggle, launcherView, launcherPrompt } from "@launcher/launcher";

  // Keep API parity for the most common prop used by the host:
  // <Compass client:load uiLang={uiLang} />
  let { uiLang = "en" } = $props();

  // Translate clicks on legacy data attributes -> launcher actions
  function handleClick(e) {
    try {
      const viewEl = e.target.closest && e.target.closest("[data-compass-view]");
      const promptEl = e.target.closest && e.target.closest("[data-compass-prompt]");
      const toggleEl = e.target.closest && e.target.closest("[data-compass-toggle]");

      if (viewEl) {
        e.preventDefault();
        const trigger = viewEl.getAttribute("data-compass-view");
        if (trigger) launcherView(trigger);
        return;
      }

      if (promptEl) {
        e.preventDefault();
        const promptText = promptEl.getAttribute("data-compass-prompt");
        if (promptText) launcherToggle(promptText);
        return;
      }

      if (toggleEl) {
        e.preventDefault();
        launcherToggle();
        return;
      }
    } catch (err) {
      // Defensive: never break a click handler due to shim logic
      console.debug("Launcher shim click handler error:", err);
    }
  }

  // Translate legacy global events -> new launcher helpers
  function handleLegacyEvent(e) {
    try {
      const t = e?.type;
      if (!t) return;

      if (t === "toggle-compass") {
        const initialQuery = e.detail?.initialQuery || "";
        launcherToggle(initialQuery);
      } else if (t === "open-view") {
        const viewTrigger = e.detail?.viewTrigger;
        if (viewTrigger) launcherView(viewTrigger);
      } else if (t === "execute-command") {
        const command = e.detail?.command;
        if (command) launcherPrompt(command);
      }
    } catch (err) {
      console.debug("Launcher shim event handler error:", err);
    }
  }

  onMount(() => {
    // Global click translation: handle legacy data-* usage
    document.addEventListener("click", handleClick, { capture: true });

    // Legacy global event names (pre-migration)
    window.addEventListener("toggle-compass", handleLegacyEvent);
    window.addEventListener("open-view", handleLegacyEvent);
    window.addEventListener("execute-command", handleLegacyEvent);

    // Helpful debug message (not noisy)
    if (typeof window !== "undefined" && !window.__LAUNCHER_SHIM_NOTICE__) {
      // once-per-page console hint for devs
      console.debug(
        "[Launcher Shim] Compass shim active. Migrate imports to @launcher/launcher and data-* attributes to data-launcher-*."
      );
      window.__LAUNCHER_SHIM_NOTICE__ = true;
    }

    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
      window.removeEventListener("toggle-compass", handleLegacyEvent);
      window.removeEventListener("open-view", handleLegacyEvent);
      window.removeEventListener("execute-command", handleLegacyEvent);
    };
  });
</script>

<!-- Render the new Launcher and forward props/attributes/slots -->
<Launcher uiLang={uiLang} {...$$restProps}>
  <slot />
</Launcher>

<style>
  /* Intentionally blank - Launcher provides styles.
     This shim should have zero visual footprint. */
</style>
