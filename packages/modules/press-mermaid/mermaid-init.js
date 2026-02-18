/**
 * Mermaid Client Initializer
 *
 * Self-contained script loaded via the module `scripts` pipeline.
 * - Detects `pre code.language-mermaid` blocks on the page
 * - Dynamically imports Mermaid from CDN only when diagrams exist
 * - Renders diagrams client-side, replacing code blocks with SVGs
 * - Integrates with Standard's design-system CSS custom properties
 * - Re-runs on Astro view-transition page swaps
 *
 * @module press-mermaid
 */

const MERMAID_CDN =
  "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs";

let mermaidLib = null;

/**
 * Lazily import Mermaid from CDN (ESM). Cached after first call.
 */
async function loadMermaid() {
  if (mermaidLib) return mermaidLib;
  const mod = await import(/* @vite-ignore */ MERMAID_CDN);
  mermaidLib = mod.default;
  return mermaidLib;
}

/**
 * Resolve a CSS color value to a hex string that Mermaid can parse.
 * Mermaid v10 only supports hex/rgb/hsl — not oklch(), color-mix(), etc.
 */
function resolveToHex(cssValue, fallback) {
  if (!cssValue || cssValue === fallback) return fallback;
  if (/^#[0-9a-f]{3,8}$/i.test(cssValue)) return cssValue;
  try {
    const el = document.createElement("div");
    el.style.color = cssValue;
    document.body.appendChild(el);
    const resolved = getComputedStyle(el).color;
    document.body.removeChild(el);
    const match = resolved.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const [, r, g, b] = match;
      return (
        "#" +
        [r, g, b].map((c) => Number(c).toString(16).padStart(2, "0")).join("")
      );
    }
    return fallback;
  } catch {
    return fallback;
  }
}

let initialized = false;

/**
 * Scan the page for mermaid code fences and render them.
 * Safe to call multiple times (idempotent per block).
 */
async function renderMermaidDiagrams() {
  const blocks = document.querySelectorAll(
    "pre code.language-mermaid:not([data-mermaid-processed])",
  );
  if (blocks.length === 0) return;

  let lib;
  try {
    lib = await loadMermaid();
  } catch (err) {
    console.error("[Mermaid] Failed to load library:", err);
    return;
  }

  if (!initialized) {
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fallback) => {
      const raw = cs.getPropertyValue(name).trim() || fallback;
      return resolveToHex(raw, fallback);
    };

    lib.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "loose",
      fontFamily: "inherit",
      themeVariables: {
        primaryColor: v("--color-accent", "#3b82f6"),
        primaryTextColor: v("--color-foreground", "#1a1a1a"),
        primaryBorderColor: v("--color-border", "#e5e7eb"),
        lineColor: v("--color-border", "#e5e7eb"),
        secondaryColor: v("--color-muted", "#6b7280"),
        tertiaryColor: v("--color-background", "#ffffff"),
        background: v("--color-background", "#ffffff"),
        mainBkg: v("--color-background", "#ffffff"),
        textColor: v("--color-foreground", "#1a1a1a"),
        nodeBorder: v("--color-border", "#e5e7eb"),
        clusterBkg: v("--color-background", "#ffffff"),
        clusterBorder: v("--color-border", "#e5e7eb"),
        titleColor: v("--color-foreground", "#1a1a1a"),
        edgeLabelBackground: v("--color-background", "#ffffff"),
        fontFamily: "inherit",
      },
    });
    initialized = true;
  }

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    block.setAttribute("data-mermaid-processed", "true");

    const code = (block.textContent || "").trim();
    if (!code) continue;

    try {
      const { svg } = await lib.render(`mmd-${Date.now()}-${i}`, code);

      const container = document.createElement("div");
      container.className = "mermaid-rendered";
      container.innerHTML = svg;

      const pre = block.closest("pre");
      const wrapper = pre?.closest(".stnd-code-block");
      const target = wrapper || pre;
      if (target) target.replaceWith(container);
      else block.replaceWith(container);
    } catch (err) {
      console.error(`[Mermaid] Render error (diagram ${i}):`, err);
    }
  }
}

// --- Bootstrap ---------------------------------------------------------------
document.addEventListener("astro:page-load", renderMermaidDiagrams);
