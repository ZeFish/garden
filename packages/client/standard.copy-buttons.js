(function () {
  /**
   * Copy Buttons - Add copy-to-clipboard functionality to code blocks
   *
   * Automatically adds a "Copy" button to every <pre><code> element.
   * Features:
   * - Uses icon from Phosphor icon set (ph:copy)
   * - Gracefully handles missing Clipboard API (shows warning)
   * - Prevents duplicate buttons on re-initialization
   * - Shows "Copied!" feedback for 2 seconds
   * - Accessible with proper aria-label
   * - Button stays fixed during horizontal scroll
   *
   * @version @VERSION_PLACEHOLDER@
   */

  // Phosphor icon SVG paths (from @iconify-json/ph)
  const ICON_COPY = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z"/></svg>';
  const ICON_CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="m229.66 77.66l-128 128a8 8 0 0 1-11.32 0l-56-56a8 8 0 0 1 11.32-11.32L96 188.69L218.34 66.34a8 8 0 0 1 11.32 11.32"/></svg>';
  const ICON_ERROR = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m-8 56a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0Zm8 104a12 12 0 1 1 12-12a12 12 0 0 1-12 12"/></svg>';

  /**
   * Initialize copy buttons on all code blocks
   */
  function initCopyButtons() {
    const log = (window.standard && window.standard.log) || console;
    // Defensive check: does clipboard API exist?
    if (!navigator.clipboard) {
      if (log.warn) log.warn("Clipboard API not available (requires HTTPS)");
      return;
    }

    document.querySelectorAll("pre > code").forEach((el) => {
      // Don't add button twice if called multiple times
      if (el.parentNode.querySelector(".copy-button")) {
        return;
      }

      const btn = document.createElement("button");
      btn.className = "copy-button";
      btn.innerHTML = ICON_COPY;
      btn.setAttribute("aria-label", "Copy code to clipboard");

      btn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(el.innerText);
          btn.innerHTML = ICON_CHECK;
          btn.classList.add("copied");

          setTimeout(() => {
            btn.innerHTML = ICON_COPY;
            btn.classList.remove("copied");
          }, 2000);
        } catch (err) {
          if (log.error) log.error("Failed to copy:", err);
          btn.innerHTML = ICON_ERROR;
          btn.classList.add("failed");
          btn.setAttribute("aria-label", "Failed to copy code");

          setTimeout(() => {
            btn.innerHTML = ICON_COPY;
            btn.classList.remove("failed");
            btn.setAttribute("aria-label", "Copy code to clipboard");
          }, 2000);
        }
      };

      el.parentNode.append(btn);
    });
  }

  /**
   * Auto-initialize on DOM ready
   */
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initCopyButtons);
    } else {
      initCopyButtons();
    }
  }

  // Expose for manual re-initialization (e.g., after HTMX swaps)
  if (typeof window !== "undefined") {
    window.initCopyButtons = initCopyButtons;
  }
})();
