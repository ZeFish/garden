/**
 * Standard Garden OS: Gesture Module
 * Handles gestures for navigation and system actions
 *
 * Features:
 * - iOS-style swipe-right to go back
 * - Double-click anywhere to open Compass
 */

import Log from "@stnd/log";

const log = Log({ scope: "Gestures" });

// Configuration
const SWIPE_THRESHOLD = 30; // Minimum horizontal distance (px) to trigger navigation (Lowered for easier activation)
const SWIPE_MAX_VERTICAL = 150; // Maximum vertical movement (px) to still count as horizontal swipe (Increased to allow diagonal movement)
const EDGE_ZONE = 70; // Distance from left edge (px) where swipe can start (Increased for easier activation)
const VELOCITY_THRESHOLD = 0.2; // Minimum velocity (px/ms) for swipe detection (Lowered)

let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let isSwiping = false;
let isLocked = false; // True if we have decided this is a horizontal swipe

// Double-click detection
let lastClickTime = 0;
const DOUBLE_CLICK_THRESHOLD = 400; // ms between clicks

/**
 * Initialize gesture detection
 * Adds event listeners for touch gestures and mouse interactions
 * @returns {Function|void} Cleanup function to remove event listeners, or void if not initialized
 */
/**
 * Initialize gesture detection
 * Adds event listeners for touch gestures and mouse interactions
 * @param {object} options
 * @param {Function} [options.onSwipeBack] - Callback for back swipe
 * @param {Function} [options.onDoubleClick] - Callback for double click
 * @returns {Function|void} Cleanup function to remove event listeners, or void if not initialized
 */
export function initGestures({ onSwipeBack, onDoubleClick } = {}) {
    // Touch gestures (swipe back) - only on touch devices
    if ("ontouchstart" in window && onSwipeBack) {
        const swipeHandler = (e) => handleTouchEnd(e, onSwipeBack);

        document.addEventListener("touchstart", handleTouchStart, { passive: true });
        document.addEventListener("touchmove", handleTouchMove, { passive: false });
        document.addEventListener("touchend", swipeHandler, { passive: true });

        // Store cleanup for this specific set of listeners
        // (Note: To keep this simple and robust, we're using a closure here. 
        // In a full class-based system we might store references differently.)
        window.__standard_swipe_cleanup = () => {
            document.removeEventListener("touchstart", handleTouchStart);
            document.removeEventListener("touchmove", handleTouchMove);
            document.removeEventListener("touchend", swipeHandler);
        };
    }

    // Double-click (all devices)
    if (onDoubleClick) {
        const dblClickHandler = (e) => handleDoubleClick(e, onDoubleClick);
        document.addEventListener("dblclick", dblClickHandler);
        window.__standard_dbl_cleanup = () => document.removeEventListener("dblclick", dblClickHandler);
    }

    log.info("👆 Gestures initialized");

    // Return cleanup function
    return () => {
        if (window.__standard_swipe_cleanup) window.__standard_swipe_cleanup();
        if (window.__standard_dbl_cleanup) window.__standard_dbl_cleanup();
    };
}


/**
 * Handle touch start event
 * Records initial touch position if near left edge
 */
function handleTouchStart(e) {
    // Don't trigger if touching an input element
    const target = e.target;
    if (shouldIgnoreTarget(target)) {
        return;
    }

    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchStartTime = Date.now();

    // Only enable swiping if starting from left edge
    isSwiping = touchStartX <= EDGE_ZONE;
    isLocked = false;

    // Ensure we start clean if we are about to swipe
    if (isSwiping) {
        document.body.style.transition = "none";
    }
}

/**
 * Handle touch move event
 * Prevents default behavior if we're performing a navigation swipe
 */
function handleTouchMove(e) {
    if (!isSwiping) {
        return;
    }

    const touch = e.touches[0];
    if (!touch) {
        return;
    }

    const deltaX = touch.clientX - touchStartX;
    const deltaY = Math.abs(touch.clientY - touchStartY);

    // Determine if we should lock into horizontal swipe
    if (!isLocked) {
        // If moved enough to decide
        if (Math.abs(deltaX) > 5 || deltaY > 5) {
            if (deltaX > 5 && deltaX > deltaY) {
                // It's a horizontal swipe to the right
                isLocked = true;
            } else if (deltaY >= deltaX) {
                // It's likely a scroll, cancel swipe detection
                // CLEANUP: Reset transition since we set it to 'none' in touchStart
                document.body.style.transition = "";
                isSwiping = false;
                return;
            }
        }
    }

    if (isLocked) {
        // Prevent scrolling
        e.preventDefault();

        // Visual feedback: Slide the body
        const translateX = Math.max(0, deltaX); // Only positive translation
        requestAnimationFrame(() => {
            document.body.style.transform = `translateX(${translateX}px)`;
        });
    }
}

/**
 * Handle touch end event
 * Triggers navigation if swipe threshold is met
 */
/**
 * Handle touch end event
 * Triggers navigation if swipe threshold is met
 * @param {Event} e
 * @param {Function} callback
 */
function handleTouchEnd(e, callback) {
    if (!isSwiping) {
        return;
    }

    if (!isLocked) {
        // If we started swiping (in zone) but never locked (tap, small jitter, or vertical scroll handled elsewhere)
        // We MUST cleanup the transition style we set in Start
        document.body.style.transition = "";
        isSwiping = false;
        return;
    }

    const touch = e.changedTouches[0];
    if (!touch) {
        resetSwipe();
        return;
    }

    const deltaX = touch.clientX - touchStartX;
    const deltaY = Math.abs(touch.clientY - touchStartY);
    const deltaTime = Date.now() - touchStartTime;
    const velocity = Math.abs(deltaX) / deltaTime;

    // Check if this was a valid back swipe
    const isValidSwipe =
        deltaX > SWIPE_THRESHOLD && // Must meet minimum distance
        deltaY < SWIPE_MAX_VERTICAL && // Mostly horizontal
        (velocity > VELOCITY_THRESHOLD || // Fast flick
            deltaX > window.innerWidth * 0.3); // OR Dragged significantly

    if (isValidSwipe && callback) {
        callback();
        // We leave the transform as is, assuming navigation will swap the body
    } else {
        // Snap back
        resetSwipe();
    }

    // Reset state
    isSwiping = false;
    isLocked = false;
    touchStartX = 0;
    touchStartY = 0;
    touchStartTime = 0;
}

/**
 * Reset the swipe animation (snap back)
 */
function resetSwipe() {
    requestAnimationFrame(() => {
        document.body.style.transition = "transform 0.3s ease-out";
        document.body.style.transform = "";

        // Clean up transition after it's done
        setTimeout(() => {
            // Only clear if we haven't started a new swipe
            if (!isSwiping) {
                document.body.style.transition = "";
            }
        }, 300);
    });
}

/**
 * Navigate back in browser history
 * Uses window.history.back(), which Astro View Transitions handle automatically
 */
function navigateBack() {
    // Check if there's history to go back to
    if (window.history.length > 1) {
        try {
            // Use browser's back navigation
            // Astro's View Transitions will make this smooth
            window.history.back();
            log.info("← Swipe back navigation triggered");
        } catch (err) {
            log.error("Navigation failed:", err);
            resetSwipe();
        }
    } else {
        log.info("No history to go back to");
        resetSwipe();
    }
}

/**
 * Check if we should ignore gestures on this target element
 * @param {Element} target - The target element
 * @returns {boolean} - True if we should ignore gestures
 */
function shouldIgnoreTarget(target) {
    // Ignore gestures on interactive elements
    const ignoredTags = ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"];
    if (ignoredTags.includes(target.tagName)) {
        return true;
    }

    // Ignore if element is contentEditable
    if (target.isContentEditable) {
        return true;
    }

    // Ignore if inside an element with horizontal scrolling
    let el = target;
    while (el && el !== document.body) {
        const overflowX = window.getComputedStyle(el).overflowX;
        if (
            (overflowX === "scroll" || overflowX === "auto") &&
            el.scrollWidth > el.clientWidth
        ) {
            return true;
        }
        el = el.parentElement;
    }

    return false;
}

/**
 * Handle double-click event
 * Opens the Compass command palette
 */
/**
 * Handle double-click event
 * Opens the Compass command palette
 * @param {Event} e
 * @param {Function} callback
 */
function handleDoubleClick(e, callback) {
    // Don't trigger if double-clicking on interactive elements or text selections
    const target = e.target;

    // Ignore if text is selected (user might be highlighting text)
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
        return;
    }

    // Ignore double-clicks on interactive elements
    const ignoredTags = [
        "INPUT",
        "TEXTAREA",
        "SELECT",
        "BUTTON",
        "A",
        "CODE",
        "PRE",
    ];
    if (ignoredTags.includes(target.tagName)) {
        return;
    }

    // Ignore if inside contentEditable
    if (target.isContentEditable) {
        return;
    }

    // Ignore if inside an element that might want double-click (like text editor)
    let el = target;
    while (el && el !== document.body) {
        if (
            el.getAttribute("contenteditable") === "true" ||
            el.classList.contains("editor")
        ) {
            return;
        }
        el = el.parentElement;
    }

    // Execute callback
    if (callback) callback();
}
