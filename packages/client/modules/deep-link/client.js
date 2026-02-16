/**
 * Deep Link - Self-initializing Module
 *
 * Enables Cmd/Ctrl+Shift+L to copy a text fragment link for the current selection.
 */
import { initTextFragments } from "../../deep-link.js";

if (typeof window !== "undefined") {
    initTextFragments({
        onSuccess: () => window.toast?.("Link to highlight copied"),
        onError: (msg) => window.toast?.(msg ?? "Failed to copy link", "error"),
    });
}
