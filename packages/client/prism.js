/**
 * Prism Client — DOM Enhancer
 *
 * Ensures syntax highlighting is applied to all code blocks.
 * Designed to work with Prism.js loaded from a CDN.
 *
 * @module @stnd/client/prism
 */

import Log from "@stnd/log";

const log = Log({ scope: "Prism" });

// Prism Autoloader dynamically injects <script> tags for grammar files and then
// cleans them up with `script.parentNode.removeChild(script)`. During View Transitions
// or client-side page swaps, the parent node (<head>) is replaced while in-flight
// scripts complete, causing the native removeChild call to throw `NotFoundError`.
if (typeof window !== "undefined" && !window.__stnd_prism_removeChild_patched__) {
    window.__stnd_prism_removeChild_patched__ = true;
    const originalRemoveChild = Node.prototype.removeChild;
    Node.prototype.removeChild = function (child) {
        if (child && child.parentNode !== this) {
            try {
                if (typeof child.remove === "function") {
                    child.remove();
                }
            } catch {}
            return child;
        }
        return originalRemoveChild.call(this, child);
    };
}

/**
 * Trigger Prism highlighting on the whole document.
 * Safe to call even if Prism is not yet loaded (it will wait or skip).
 */
export function initPrism() {
    if (typeof window === "undefined") return;

    // @ts-ignore
    if (window.Prism) {
        // @ts-ignore
        window.Prism.highlightAll();
        log.debug("Highlighted code blocks");
    } else {
        // If Prism is loaded via async script, it might not be ready yet.
        // Prism usually highlights on DOMContentLoaded, but for SPA/ViewTransitions
        // we need to be explicit.
        log.debug("Prism not found on window, skipping highlight");
    }
}

/**
 * Alias for initPrism — call after View Transition navigation
 * to highlight any new code blocks that appeared in the DOM.
 */
export const refreshPrism = initPrism;
