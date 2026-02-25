/**
 * Deep Link — Configured initializer
 *
 * Wraps initTextFragments with app-specific callbacks (toast notifications).
 * Called by the @stnd/store script runner on load and after View Transitions.
 */
import { initTextFragments } from "@stnd/client/deep-link.js";

export function init() {
  initTextFragments({
    onSuccess: () => window.toast?.("Link to highlight copied"),
    onError: (msg) => window.toast?.(msg ?? "Failed to copy link", "error"),
  });
}
