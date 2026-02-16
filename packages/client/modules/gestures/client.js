/**
 * Gestures - Self-initializing Module
 *
 * Enables swipe-back navigation and double-click actions with sensible defaults.
 */
import { initGestures } from "../../gestures.js";

if (typeof window !== "undefined") {
    initGestures({
        onSwipeBack: () => window.history.back(),
    });
}
