/**
 * Standard Framework: E-Ink Detection Module
 * Detects e-ink displays and applies appropriate styling
 *
 * 🌐 RUNS ON: User's browser
 * 🎯 PURPOSE: Optimize for e-ink device physical limitations
 *
 * E-ink devices have two specific physical limitations:
 * 1. Ghosting: Transitions and animations look like messy smears
 * 2. Contrast: Subtle grays get lost. Need pure black and white.
 *
 * Detection Strategy:
 * 1. CSS Media Query: @media (update: slow) - Most reliable
 * 2. Monochrome display detection: @media (monochrome)
 * 3. URL Parameter: ?eink=true - Manual override
 */

import logger from "./logger.js";

const log = logger({ scope: "E-Ink" });

const EINK_CLASS = "standard-eink";

/**
 * Check if the device is an e-ink display
 * @returns {boolean} True if e-ink device detected
 */
function isEInkDevice() {
  // 1. Check CSS Media Query for slow update rate (e-ink displays)
  const slowUpdateQuery = window.matchMedia("(update: slow)");
  if (slowUpdateQuery.matches) {
    log.info("E-ink detected via update: slow");
    return true;
  }

  // 2. Check for monochrome display (many e-readers)
  const monochromeQuery = window.matchMedia("(monochrome)");
  if (monochromeQuery.matches) {
    log.info("E-ink detected via monochrome display");
    return true;
  }

  // 3. Optional: Check for known e-reader user agents
  // Note: This is less reliable as user agents can be spoofed
  const userAgent = navigator.userAgent || "";
  const knownEInkPatterns = [
    /Kindle/i,
    /Silk/i, // Amazon Silk browser (Fire tablets, some Kindles)
    /NOOK/i,
    /Kobo/i,
    /PocketBook/i,
    /Boox/i,
  ];

  for (const pattern of knownEInkPatterns) {
    if (pattern.test(userAgent)) {
      log.info("E-ink detected via user agent:", userAgent);
      return true;
    }
  }

  return false;
}

/**
 * Check if e-ink mode is enabled via URL parameter
 * @returns {boolean} True if ?eink=true in URL
 */
function isEInkUrlParam() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get("eink") === "true";
}

/**
 * Apply or remove e-ink mode
 * @param {boolean} enable - Whether to enable e-ink mode
 */
function applyEInkMode(enable) {
  const htmlElement = document.documentElement;

  if (enable) {
    htmlElement.classList.add(EINK_CLASS);
    log.info("E-ink mode enabled");
  } else {
    htmlElement.classList.remove(EINK_CLASS);
    log.info("E-ink mode disabled");
  }
}

/**
 * Toggle e-ink mode on/off
 * @returns {boolean} New state of e-ink mode
 */
export function toggleEInkMode() {
  const htmlElement = document.documentElement;
  const currentlyEnabled = htmlElement.classList.contains(EINK_CLASS);
  const newState = !currentlyEnabled;

  applyEInkMode(newState);

  return newState;
}

/**
 * Check if e-ink mode is currently active
 * @returns {boolean} True if e-ink mode is active
 */
export function isEInkModeActive() {
  return document.documentElement.classList.contains(EINK_CLASS);
}

/**
 * Initialize e-ink detection and apply mode if needed
 * @param {Object} options - Configuration options (kept for backward compatibility)
 */
export function initEInk(options = {}) {
  log.info("Initializing e-ink detection...");

  // Priority order:
  // 1. URL parameter (highest - for testing/debugging)
  // 2. Device detection (lowest - automatic)

  let shouldEnableEInk = false;

  const urlParams = new URLSearchParams(window.location.search);
  const einkParam = urlParams.get("eink");

  // Check URL parameter first (testing/debugging)
  if (einkParam === "true") {
    shouldEnableEInk = true;
    log.info("E-ink mode enabled via URL parameter");
  } else if (einkParam === "false") {
    shouldEnableEInk = false;
    log.info("E-ink mode disabled via URL parameter");
  } else {
    // Fall back to device detection
    shouldEnableEInk = isEInkDevice();
    if (shouldEnableEInk) {
      log.info("E-ink device detected, enabling mode");
    }
  }

  // Apply the mode
  applyEInkMode(shouldEnableEInk);

  // Set up media query listeners to detect changes
  // (in case user connects/disconnects external display)
  const slowUpdateQuery = window.matchMedia("(update: slow)");
  const monochromeQuery = window.matchMedia("(monochrome)");

  // Only auto-switch if no explicit user preference is stored
  const handleMediaChange = () => {
    // If URL param is set, we stick to it and ignore media changes?
    // The previous logic was "don't override user preference".
    // Here we have no stored preference.
    // However, if the user explicitly set ?eink=... they probably want that to stay.
    // If they didn't set it, they want auto-detection.

    // So if URL param is NOT present, we react to media changes.
    const urlParams = new URLSearchParams(window.location.search);
    if (!urlParams.has("eink")) {
       const shouldEnable = isEInkDevice();
       applyEInkMode(shouldEnable);
    }
  };

  // Modern browsers support addEventListener on MediaQueryList.
  // If it's not available, we skip listeners instead of using deprecated fallbacks.
  if (
    typeof slowUpdateQuery.addEventListener === "function" &&
    typeof monochromeQuery.addEventListener === "function"
  ) {
    slowUpdateQuery.addEventListener("change", handleMediaChange);
    monochromeQuery.addEventListener("change", handleMediaChange);
  } else {
    log.warn(
      "MediaQueryList.addEventListener not supported; E-ink auto-detection will not react to display changes."
    );
  }

  log.success("E-ink detection initialized");
}

/**
 * Manually enable e-ink mode
 */
export function enableEInkMode() {
  applyEInkMode(true);
}

/**
 * Manually disable e-ink mode
 */
export function disableEInkMode() {
  applyEInkMode(false);
}

/**
 * Reset e-ink mode and re-detect
 */
export function resetEInkMode() {
  // Re-detect based on device
  const shouldEnable = isEInkDevice();
  applyEInkMode(shouldEnable);
}
