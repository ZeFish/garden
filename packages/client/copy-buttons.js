/**
 * Copy Buttons — DOM Enhancer
 *
 * Adds a copy-to-clipboard button to every <pre><code> block.
 * Reuses the existing copyToClipboard utility from @stnd/client.
 *
 * Features:
 * - Phosphor icon SVGs (copy, check, error)
 * - Accessible (aria-label, visual feedback)
 * - Idempotent — skips already-enhanced blocks
 * - Works with View Transitions (call refresh after navigation)
 *
 * @module @stnd/client/copy-buttons
 */

import copyToClipboard from "./copy-to-clipboard.js";
import Log from "@stnd/log";

const log = Log({ scope: "CopyButtons" });

// Phosphor icon SVGs (ph:copy, ph:check, ph:warning-circle)
const ICON_COPY =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z"/></svg>';

const ICON_CHECK =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="m229.66 77.66l-128 128a8 8 0 0 1-11.32 0l-56-56a8 8 0 0 1 11.32-11.32L96 188.69L218.34 66.34a8 8 0 0 1 11.32 11.32"/></svg>';

const ICON_ERROR =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m-8 56a8 8 0 0 1 16 0v56a8 8 0 0 1-16 0Zm8 104a12 12 0 1 1 12-12a12 12 0 0 1-12 12"/></svg>';

const FEEDBACK_DURATION_MS = 2000;

/**
 * Attach a copy button to a single <pre> element containing a <code> child.
 * @param {HTMLElement} pre — The <pre> element
 */
function enhancePre(pre) {
  const code = pre.querySelector("code");
  if (!code) return;

  // Already enhanced — skip
  if (pre.closest(".stnd-code-block") || pre.querySelector(".copy-button")) return;

  const btn = document.createElement("button");
  btn.className = "copy-button icon outline";
  btn.innerHTML = ICON_COPY;
  btn.setAttribute("aria-label", "Copy code to clipboard");

  btn.addEventListener("click", async () => {
    const ok = await copyToClipboard(code.innerText);

    if (ok) {
      btn.innerHTML = ICON_CHECK;
      btn.classList.add("copied");
      setTimeout(() => {
        btn.innerHTML = ICON_COPY;
        btn.classList.remove("copied");
      }, FEEDBACK_DURATION_MS);
    } else {
      log.warn("Clipboard write failed");
      btn.innerHTML = ICON_ERROR;
      btn.classList.add("failed");
      btn.setAttribute("aria-label", "Failed to copy code");
      setTimeout(() => {
        btn.innerHTML = ICON_COPY;
        btn.classList.remove("failed");
        btn.setAttribute("aria-label", "Copy code to clipboard");
      }, FEEDBACK_DURATION_MS);
    }
  });

  // Wrap pre in a container to allow absolute positioning of the button
  // that doesn't scroll with the code content.
  const wrapper = document.createElement("div");
  wrapper.className = "stnd-code-block";
  pre.parentNode.insertBefore(wrapper, pre);
  wrapper.appendChild(pre);
  wrapper.appendChild(btn);
}

/**
 * Scan the document (or a subtree) for <pre><code> blocks and enhance them.
 *
 * @param {Element|Document} [root=document] — Scope to search within
 * @returns {number} Number of newly enhanced code blocks
 */
export function initCopyButtons(root = document) {
  const pres = root.querySelectorAll("pre:has(> code)");
  let count = 0;

  for (const pre of pres) {
    if (!pre.closest(".stnd-code-block") && !pre.querySelector(".copy-button")) {
      enhancePre(pre);
      count++;
    }
  }

  if (count > 0) {
    log.debug(`Enhanced ${count} code block(s)`);
  }

  return count;
}

/**
 * Alias for initCopyButtons — call after View Transition navigation
 * to enhance any new code blocks that appeared in the DOM.
 */
export const refreshCopyButtons = initCopyButtons;
