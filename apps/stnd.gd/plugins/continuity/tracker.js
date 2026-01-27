/**
 * Continuity Tracker - Client-Side
 *
 * 1. Automatically tracks the last visited page path (Cookie).
 * 2. Manages scroll position restoration (SessionStorage).
 *
 * Uses cookie storage for path so it persists across sessions and is available server-side.
 * Uses sessionStorage for scroll so it persists during session but resets when tab is closed.
 */

(function initContinuityTracker() {
  if (typeof window === "undefined") return;

  const currentPath = window.location.pathname;

  // Skip tracking for certain paths
  const shouldSkip =
    currentPath === "/" ||
    currentPath === "/resume" ||
    currentPath.match(/^\/(api|_|favicon)/) ||
    currentPath.match(/\.(png|jpg|jpeg|gif|svg|css|js|woff|woff2|ttf|ico)$/);

  if (!shouldSkip) {
    // 1. Path Tracking (Cookie)
    const expires = new Date();
    expires.setDate(expires.getDate() + 365);
    document.cookie = `continuity:last-page=${encodeURIComponent(currentPath)}; path=/; expires=${expires.toUTCString()}; SameSite=Lax; Secure`;

    // 2. Scroll Restoration
    if (currentPath !== "/index.html") {
      const savedScroll = sessionStorage.getItem(`stdn_scroll_${currentPath}`);
      if (savedScroll) {
        const targetScroll = parseInt(savedScroll, 10);
        let attempts = 0;
        const maxAttempts = 10;

        const restoreScroll = () => {
          attempts += 1;
          if (document.readyState === "complete" || attempts >= maxAttempts) {
            window.scrollTo({ top: targetScroll, behavior: "auto" });
            return;
          }
          window.requestAnimationFrame(restoreScroll);
        };
        window.requestAnimationFrame(restoreScroll);
      }

      // 3. Scroll Tracking
      window.addEventListener("scroll", () => {
        if (window._scrollTimeout) clearTimeout(window._scrollTimeout);
        window._scrollTimeout = setTimeout(() => {
          sessionStorage.setItem(`stdn_scroll_${currentPath}`, String(window.scrollY));
        }, 350);
      }, { passive: true });
    }
  }
})();

