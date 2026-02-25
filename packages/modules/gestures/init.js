/**
 * Gestures — Configured initializer
 *
 * Wraps initGestures with app-specific defaults (swipe-back navigation).
 * Called by the @stnd/store script runner on load and after View Transitions.
 */
import { initGestures } from "@stnd/client/gestures.js";

export function init() {
  initGestures({
    onSwipeBack: () => window.history.back(),
  });
}
