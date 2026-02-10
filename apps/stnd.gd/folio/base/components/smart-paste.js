/**
 * SMART PASTE - "The Magic Paste"
 *
 * When pasting a URL over selected text, automatically creates a Markdown link
 * instead of replacing the text. This anticipates user intent and keeps the flow
 * unbroken.
 *
 * Example:
 * - Selected text: "Standard Garden"
 * - Paste URL: "https://standard.garden"
 * - Result: [Standard Garden](https://standard.garden)
 *
 * The Standard Way: Cmd+V over selected text = instant link.
 */

import { EditorView } from "@codemirror/view";

/**
 * Checks if a string is a valid URL
 * Supports: http://, https://, www., and bare domains
 */
function isUrl(text) {
  if (!text || typeof text !== "string") return false;

  const trimmed = text.trim();

  // Quick pattern checks for common URL formats
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("www.")
  ) {
    return true;
  }

  // Check for domain-like patterns (e.g., example.com, github.com/user/repo)
  // Must have at least one dot and look like a domain
  const domainPattern =
    /^[a-zA-Z0-9][a-zA-Z0-9-_.]*\.[a-zA-Z]{2,}(\/[^\s]*)?$/;
  if (domainPattern.test(trimmed)) {
    return true;
  }

  // Try URL constructor for more complex cases
  try {
    // If it doesn't have a protocol, try adding one
    const testUrl = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    const url = new URL(testUrl);
    // Valid URL must have a proper hostname
    return url.hostname && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/**
 * Normalizes a URL to ensure it has a protocol.
 *
 * - Preserves existing http/https URLs as-is.
 * - Treats www.* URLs as web URLs and prefixes https://.
 * - For other protocol-less inputs, prefixes https:// by default.
 */
function normalizeUrl(url) {
  const trimmed = url.trim();

  // Already has protocol (e.g., http://example.com, https://example.com)
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  // Explicitly handle www.* URLs as web URLs
  if (trimmed.startsWith("www.")) {
    return `https://${trimmed}`;
  }

  // Add https:// by default for bare domains and other protocol-less URLs
  return `https://${trimmed}`;
}

/**
 * Escapes markdown special characters in link text to prevent breaking markdown syntax.
 * Escapes square brackets and backslashes which can break markdown link syntax.
 */
function escapeMarkdownLinkText(text) {
  return text.replace(/\\/g, "\\\\").replace(/\[/g, "\\[").replace(/\]/g, "\\]");
}

/**
 * Escapes parentheses in URLs to prevent breaking markdown link syntax.
 */
function escapeMarkdownUrl(url) {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29");
}

/**
 * Extension for smart paste that creates markdown links when pasting URLs
 */
export const smartPasteExtension = EditorView.domEventHandlers({
  paste(event, view) {
    // Get the clipboard text
    const clipboardText = event.clipboardData?.getData("text/plain");

    if (!clipboardText) {
      // No text in clipboard, let default behavior handle it
      return false;
    }

    // Check if text is selected
    const { from, to } = view.state.selection.main;
    const hasSelection = from !== to;

    if (!hasSelection) {
      // No selection, let default paste behavior happen
      return false;
    }

    // Check if clipboard contains a URL
    if (!isUrl(clipboardText)) {
      // Not a URL, let default paste behavior happen
      return false;
    }

    // **THE MAGIC**: Create markdown link instead of replacing text
    const selectedText = view.state.sliceDoc(from, to);
    const normalizedUrl = normalizeUrl(clipboardText);
    
    // Escape special characters to prevent breaking markdown syntax
    const escapedText = escapeMarkdownLinkText(selectedText);
    const escapedUrl = escapeMarkdownUrl(normalizedUrl);
    
    const markdownLink = `[${escapedText}](${escapedUrl})`;

    // Insert the markdown link
    view.dispatch({
      changes: { from, to, insert: markdownLink },
      selection: { anchor: from + markdownLink.length },
    });

    // Prevent default paste behavior
    event.preventDefault();
    return true;
  },
});
