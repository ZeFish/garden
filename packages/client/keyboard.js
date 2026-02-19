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
  const shortcutId =
    id || `${meta ? "Meta+" : ""}${shift ? "Shift+" : ""}${key}`;

  if (shortcutRegistry.has(shortcutId)) {
    log.error(
      `Duplicate keyboard shortcut registered: ${shortcutId}`,
      `\nSee: https://stnd.build/duplicate-shortcut`,
    );
  }

  shortcutRegistry.set(shortcutId, { key, meta, shift, action });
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
  window.addEventListener("keydown", (e) =>
    handleGlobalKeyboard(e, { onTypeSearch }),
  );
}

/**
 * Handle global keyboard shortcuts
 * @param {KeyboardEvent} e - The keyboard event
 * @param {object} options
 */
function handleGlobalKeyboard(e, { onTypeSearch }) {
  const target = e.target;
  const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const isCmd = isMac ? e.metaKey : e.ctrlKey;

  // Don't trigger other shortcuts when typing in inputs or contentEditable
  const isTypingInField =
    ["INPUT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable;

  if (isTypingInField) {
    return;
  }

  // Check registered shortcuts
  for (const shortcut of shortcutRegistry.values()) {
    const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
    const metaMatch = shortcut.meta ? isCmd : !isCmd; // Exact match on meta modifier
    const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey; // Exact match on shift modifier

    // Loose check: If meta is NOT required, we don't strictly forbid it unless it's a typing scenario
    // But for shortcuts, we usually want precision.
    // Let's stick to the previous behavior logic:
    // If the shortcut definition says "meta: true", we need isCmd.
    // If "meta: false" (default), we usually don't care if cmd is pressed OR we explicitly don't want it.
    // To match typical app behavior: if I press Cmd+K, it shouldn't trigger a 'k' shortcut.

    // Strict matching protocol:
    if (
      keyMatch &&
      shortcut.meta === isCmd &&
      shortcut.shift === !!e.shiftKey
    ) {
      e.preventDefault();
      shortcut.action(e);
      return;
    }
  }

  // Handle Type-to-Search (if configured)
  if (onTypeSearch && shouldInitiateSearch(e)) {
    e.preventDefault();
    onTypeSearch(e.key);
  }
}
