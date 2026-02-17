/**
 * Mermaid Client Initializer
 *
 * Self-contained script loaded via the module `scripts` pipeline.
 * - Detects `pre code.language-mermaid` blocks on the page
 * - Dynamically loads Mermaid via a classic script tag (avoids ESM import
 *   chain that crashes the browser with dozens of CDN sub-fetches)
 * - Renders diagrams client-side, replacing code blocks with SVGs
 * - Integrates with Standard's design-system CSS custom properties
 * - Re-runs on Astro view-transition page swaps
 *
 * @module press-mermaid
 */

const MERMAID_CDN =
  "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js";

/**
 * Pre-configure mermaid BEFORE the UMD script loads. The UMD's IIFE runs
 * synchronously on load and reads `window.mermaidConfig` (or its internal
 * default of `startOnLoad: true`). By setting this first, we prevent
 * mermaid from scanning the DOM on its own and potentially looping.
 */
if (typeof window !== "undefined") {
  window.mermaid = window.mermaid || {};
  window.mermaid.startOnLoad = false;
}

/**
 * Load Mermaid via a classic <script> tag. The UMD build sets window.mermaid
 * and is a single file (~1.5 MB) — no ESM import chain that causes dozens of
 * sub-fetches and can crash the renderer.
 */
function loadMermaidScript() {
  return new Promise((resolve, reject) => {
    // Already loaded from a previous call
    if (window.mermaid && typeof window.mermaid.initialize === "function") {
      resolve(window.mermaid);
      return;
    }
    // Already loading — wait for the existing script
    const existing = document.querySelector(`script[src="${MERMAID_CDN}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.mermaid));
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Mermaid from CDN")),
      );
      return;
    }
    const script = document.createElement("script");
    script.src = MERMAID_CDN;
    script.onload = () => {
      if (window.mermaid && typeof window.mermaid.initialize === "function") {
        resolve(window.mermaid);
      } else {
        reject(new Error("Mermaid global not found after script load"));
      }
    };
    script.onerror = () =>
      reject(new Error("Failed to load Mermaid from CDN"));
    document.head.appendChild(script);
  });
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

  let mermaidLib;
  try {
    mermaidLib = await loadMermaidScript();
  } catch (err) {
    console.error("[Mermaid] Failed to load library:", err);
    return;
  }

  if (!initialized) {
    // Read Standard design-system tokens and resolve to hex
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fallback) => {
      const raw = cs.getPropertyValue(name).trim() || fallback;
      return resolveToHex(raw, fallback);
    };

    const colorAccent = v("--color-accent", "#3b82f6");
    const colorFg = v("--color-foreground", "#1a1a1a");
    const colorBorder = v("--color-border", "#e5e7eb");
    const colorMuted = v("--color-muted", "#6b7280");
    const colorBg = v("--color-background", "#ffffff");

    mermaidLib.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "loose",
      fontFamily: "inherit",
      themeVariables: {
        primaryColor: colorAccent,
        primaryTextColor: colorFg,
        primaryBorderColor: colorBorder,
        lineColor: colorBorder,
        secondaryColor: colorMuted,
        tertiaryColor: colorBg,
        background: colorBg,
        mainBkg: colorBg,
        textColor: colorFg,
        nodeBorder: colorBorder,
        clusterBkg: colorBg,
        clusterBorder: colorBorder,
        titleColor: colorFg,
        edgeLabelBackground: colorBg,
        fontFamily: "inherit",
      },
    });
    initialized = true;
  }

  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    block.setAttribute("data-mermaid-processed", "true");

    const code = (block.textContent || "").trim();
    if (!code) continue;

    const id = `mermaid-diagram-${Date.now()}-${index}`;

    try {
      const { svg } = await mermaidLib.render(id, code);

      // Use "mermaid-rendered" class — NOT "mermaid" — to avoid triggering
      // mermaid's auto-detection which can cause an infinite render loop.
      const container = document.createElement("div");
      container.className = "mermaid-rendered";
      container.innerHTML = svg;

      const pre = block.closest("pre");
      const wrapper = pre?.closest(".stnd-code-block");
      const target = wrapper || pre;
      if (target) {
        target.replaceWith(container);
      } else {
        block.replaceWith(container);
      }
    } catch (err) {
      console.error(`[Mermaid] Render error (diagram ${index}):`, err);
    }
  }
}

// --- Bootstrap ---------------------------------------------------------------
document.addEventListener("astro:page-load", renderMermaidDiagrams);
