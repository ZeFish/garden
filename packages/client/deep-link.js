/**
 * Deep Linking Module - Text Fragment Anchors
 * 
 * Enables native browser Text Fragment API for creating links to specific text selections.
 * URL format: standard.garden/note#:~:text=specific%20paragraph
 * 
 * Browser Support:
 * - Chrome/Edge 89+
 * - Safari 16.1+
 * - Firefox (via about:config flag)
 * 
 * @see https://developer.mozilla.org/en-US/docs/Web/Text_fragments
 */

import Log from "@stnd/log";
import { generateTextFragmentUrl } from "./generate-text-fragment-url.js";

const log = Log({ scope: "DeepLink" });

/**
 * Copy text fragment link to clipboard
 * @param {Selection} selection - Browser selection object
 * @param {object} callbacks - { onSuccess, onError }
 */
async function copyTextFragmentLink(selection, { onSuccess, onError }) {
    const fragmentUrl = generateTextFragmentUrl(selection);

    if (!fragmentUrl) {
        const msg = "Please select some text first";
        log.warn(msg);
        if (onError) onError(msg);
        return;
    }

    try {
        await navigator.clipboard.writeText(fragmentUrl);
        log.info("Text fragment link copied:", fragmentUrl);
        if (onSuccess) onSuccess(fragmentUrl);
    } catch (error) {
        log.error("Failed to copy text fragment link:", error);
        if (onError) onError("Failed to copy link");
    }
}

/**
 * Initialize deep linking features
 * @param {object} options
 * @param {Function} [options.onSuccess] - Callback when link is copied (receives url)
 * @param {Function} [options.onError] - Callback when error occurs (receives message)
 * @param {boolean} [options.enableShortcut] - Whether to enable Cmd+Shift+L shortcut (default: true)
 */
export function initTextFragments({ onSuccess, onError, enableShortcut = true } = {}) {
    // Check browser support
    if (!("fragmentDirective" in document)) {
        log.warn("Text Fragments not supported in this browser");
        return;
    }

    log.info("Initializing deep linking with Text Fragment Anchors");

    if (enableShortcut) {
        // Listen for Cmd/Ctrl + Shift + L to copy link to highlight
        const handler = (e) => {
            // Cmd+Shift+L (Mac) or Ctrl+Shift+L (Windows/Linux)
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "L") {
                e.preventDefault();

                const selection = window.getSelection();
                if (selection && !selection.isCollapsed) {
                    copyTextFragmentLink(selection, { onSuccess, onError });
                } else {
                    if (onError) onError("Select text to create a link to highlight");
                }
            }
        };

        document.addEventListener("keydown", handler);
        window.__standard_deeplink_cleanup = () => document.removeEventListener("keydown", handler);

        log.info("Text fragment shortcut initialized (Cmd/Ctrl+Shift+L)");
    }

    // Enhance fragment highlight if we landed on one
    if (window.location.hash.includes(":~:text=")) {
        log.info("Page loaded with text fragment, browser will highlight automatically");
    }

    log.success("Deep linking initialized");

    return () => {
        if (window.__standard_deeplink_cleanup) window.__standard_deeplink_cleanup();
    };
}
