/**
 * @stnd/client: Keyboard Module
 * Handles global keyboard shortcuts and input management
 */
import Log from "@stnd/log";

const log = Log({ scope: "Keyboard" });

// Registry for keyboard shortcuts
const shortcutRegistry = new Map();
let isInitialized = false;

/**
 * Check if the key press should initiate a search
 * @param {KeyboardEvent} e - The keyboard event
 * @returns {boolean} - Whether to initiate search
 */
function shouldInitiateSearch(e) {
  // Don't initiate search when Ctrl, Meta, or Alt are held.
  // Shift-modified character keys (e.g. capital letters) still pass through as single-character e.key values.
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return false;
  }

  // Don't initiate search for special keys
  const specialKeys = [
    "Escape",
    "Enter",
    "Tab",
    "Backspace",
    "Delete",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "Insert",
    "F1",
    "F2",
    "F3",
    "F4",
    "F5",
    "F6",
    "F7",
    "F8",
    "F9",
    "F10",
    "F11",
    "F12",
    "Shift",
    "Control",
    "Alt",
    "Meta",
    "CapsLock",
  ];

  if (specialKeys.includes(e.key)) {
    return false;
  }

  // Don't trigger on space (preserve page scrolling) or slash (preserve browser find)
  if (e.key === " " || e.key === "/") {
    return false;
  }

  // Only trigger for alphanumeric characters (a-z, A-Z, 0-9)
  // This preserves browser functionality while enabling type-to-search
  if (/^[a-zA-Z0-9]$/.test(e.key)) {
    return true;
  }

  return false;
}

/**
 * Register a global keyboard shortcut
 * @param {object} options
 * @param {string} options.key - The key to listen for (e.g., 'k', 'Escape')
 * @param {boolean} [options.meta] - Require Meta/Cmd/Ctrl key
 * @param {boolean} [options.shift] - Require Shift key
 * @param {Function} options.action - The function to execute
 * @param {string} [options.id] - Optional ID to prevent duplicates
 */
export function registerShortcut({
  key,
  meta = false,
  shift = false,
  action,
  id,
}) {
  log.debug("registerShortcut", key, meta, shift, action, id);
  const shortcutId =
    id || `${meta ? "Meta+" : ""}${shift ? "Shift+" : ""}${key}`;

  if (shortcutRegistry.has(shortcutId)) {
    log.error(
      `Duplicate keyboard shortcut registered: ${shortcutId}`,
      `\nSee: https://stnd.build/manual/5-reference/duplicate-shortcut`,
    );
  }

  shortcutRegistry.set(shortcutId, { key, meta, shift, action });

  return () => unregisterShortcut(shortcutId);
}

/**
 * Unregister a keyboard shortcut
 * @param {string} shortcutId - The ID of the shortcut to remove
 */
export function unregisterShortcut(shortcutId) {
  if (shortcutRegistry.has(shortcutId)) {
    shortcutRegistry.delete(shortcutId);
    log.debug(`Unregistered shortcut: ${shortcutId}`);
  }
}

/**
 * Initialize global keyboard listener
 * @param {object} [options]
 * @param {Function} [options.onTypeSearch] - Callback for typing to search
 */
export function initKeyboard({ onTypeSearch } = {}) {
  if (isInitialized) {
    return;
  }
  isInitialized = true;
  // Use capture so the keyboard handler runs early in the event phase
  window.addEventListener(
    "keydown",
    (e) => handleGlobalKeyboard(e, { onTypeSearch }),
    true,
  );
}

/**
 * Handle global keyboard shortcuts
 * @param {KeyboardEvent} e - The keyboard event
 * @param {object} options
 */
function handleGlobalKeyboard(e, { onTypeSearch }) {
  // DEBUG: show what events arrive here
  // Using log.debug so you can control verbosity via your Log config
  try {
    // Some log implementations may throw on complex objects; keep it simple
    log.debug(
      "[Keyboard] key:",
      String(e.key),
      "meta:",
      !!e.metaKey,
      "ctrl:",
      !!e.ctrlKey,
      "target:",
      e.target && e.target.tagName ? e.target.tagName : String(e.target),
    );
  } catch (err) {
    // Swallow logging errors to avoid breaking keyboard handling
    // eslint-disable-next-line no-empty
  }

  const target = e.target;
  const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const isCmd = isMac ? e.metaKey : e.ctrlKey;

  // Don't trigger other shortcuts when typing in inputs or contentEditable
  const isTypingInField =
    target &&
    typeof target === "object" &&
    (["INPUT", "TEXTAREA"].includes(target.tagName) ||
      target.isContentEditable);

  if (isTypingInField) {
    return;
  }

  // Check registered shortcuts
  for (const shortcut of shortcutRegistry.values()) {
    const keyMatch =
      typeof e.key === "string" &&
      e.key.toLowerCase() === String(shortcut.key).toLowerCase();
    // Keep the matching logic explicit
    const metaMatches = !!shortcut.meta === !!isCmd;
    const shiftMatches = !!shortcut.shift === !!e.shiftKey;

    if (keyMatch && metaMatches && shiftMatches) {
      // Prevent default browser action (if any) and run the action
      try {
        e.preventDefault();
      } catch (err) {
        // ignore if preventDefault fails in weird environments
      }
      try {
        shortcut.action(e);
      } catch (err) {
        log.error("Error executing shortcut action", err);
      }
      return;
    }
  }

  // Handle Type-to-Search (if configured)
  if (onTypeSearch && shouldInitiateSearch(e)) {
    try {
      e.preventDefault();
    } catch (err) {
      // ignore
    }
    try {
      onTypeSearch(e.key);
    } catch (err) {
      log.error("Error in onTypeSearch handler", err);
    }
  }
}
