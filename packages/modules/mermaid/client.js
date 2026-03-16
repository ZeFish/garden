/**
 * Mermaid Module — Client Initializer
 *
 * Standalone module that detects and renders Mermaid diagrams.
 * Decoupled from the markdown renderer.
 *
 * Theme-aware: Uses native CSS variables via styles.css for instant color transitions.
 */

const MERMAID_CDN =
  "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

let mermaidLib = null;

async function loadMermaid() {
  if (mermaidLib) return mermaidLib;
  if (window.mermaid) {
    mermaidLib = window.mermaid;
    return mermaidLib;
  }
  try {
    const mod = await import(/* @vite-ignore */ MERMAID_CDN);
    mermaidLib = mod.default;
    window.mermaid = mermaidLib;
    return mermaidLib;
  } catch (err) {
    console.error("[Mermaid] Failed to load from CDN:", err);
    throw err;
  }
}

function resolveFont(name, fallback) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw || fallback;
}

/**
 * Clean up characters corrupted by typography post-processing or editors.
 */
function cleanMermaidCode(raw) {
  return raw
    .trim()
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/\u2014>/g, "-->")
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/-&gt;/g, "->")
    .replace(/&lt;-/g, "<-")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Render a single diagram into a container.
 * Returns the container element (or null on failure).
 */
async function renderOne(lib, code, index) {
  try {
    const { svg } = await lib.render(`mmd-${Date.now()}-${index}`, code);
    const container = document.createElement("div");
    container.className = "mermaid-rendered";
    container.dataset.mermaidSource = code;
    container.innerHTML = svg;
    return container;
  } catch (err) {
    console.error("[Mermaid] Render error:", err);
    return null;
  }
}

/**
 * First-pass render: find unprocessed code blocks and render them.
 */
async function renderMermaid() {
  const blocks = document.querySelectorAll(
    ".mermaid:not([data-mermaid-processed]), pre code.language-mermaid:not([data-mermaid-processed])",
  );
  if (blocks.length === 0) return;

  let lib;
  try {
    lib = await loadMermaid();
  } catch (err) {
    return;
  }

  lib.initialize({
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    fontFamily: resolveFont("--font-monospace", "sans-serif"),
  });

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    block.setAttribute("data-mermaid-processed", "true");

    const code = cleanMermaidCode(block.textContent || "");
    if (!code) continue;

    const container = await renderOne(lib, code, i);
    if (container) {
      const pre = block.closest("pre");
      (pre || block).replaceWith(container);
    }
  }
}

// ── Exports ──────────────────────────────────────────────────────

export function init() {
  renderMermaid();
}

export function refresh() {
  renderMermaid();
}
