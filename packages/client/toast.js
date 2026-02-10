/**
 * Standard Toast Logic
 * Triggers custom 'toast' events that the Toast.astro component listens for.
 */
export const toast = (message, type = "default", duration = 3000, action = null) => {
  if (typeof window === "undefined") return;
  
  const detail = { message, type, duration };
  if (action) detail.action = action;
  
  window.dispatchEvent(new CustomEvent("toast", { detail }));
};

// Also attach to window for non-module scripts
if (typeof window !== "undefined") {
  window.toast = toast;
}
