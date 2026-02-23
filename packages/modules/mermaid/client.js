/**
 * Mermaid Module — Client Initializer
 *
 * Standalone module that detects and renders Mermaid diagrams.
 * Decoupled from the markdown renderer.
 */

const MERMAID_CDN =
  "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

let mermaidLib = null;

async function loadMermaid() {
  if (window.mermaid) return window.mermaid;
  try {
    const mod = await import(/* @vite-ignore */ MERMAID_CDN);
    window.mermaid = mod.default;
    return mod.default;
  } catch (err) {
    console.error("[Mermaid] Failed to load from CDN:", err);
    throw err;
  }
}

function resolveColor(name, fallback) {
  if (typeof window === "undefined") return fallback;

  // 1. Resolve the CSS variable to a concrete color string (e.g. oklch)
  const el = document.createElement("div");
  el.style.color = `var(${name}, ${fallback})`;
  el.style.display = "none";
  document.documentElement.appendChild(el);
  const computedColor = getComputedStyle(el).color;
  document.documentElement.removeChild(el);

  // 2. Force conversion to RGBA using a Canvas, since Mermaid only supports hex/rgb/rgba/hsl
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return computedColor;

    ctx.globalCompositeOperation = "copy"; // Overwrite instead of blending
    ctx.fillStyle = computedColor;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;

    // data is [R, G, B, A] where A is 0-255
    const r = data[0];
    const g = data[1];
    const b = data[2];
    const a = +(data[3] / 255).toFixed(3);

    return `rgba(${r}, ${g}, ${b}, ${a})`;
  } catch (err) {
    // Fallback if canvas fails for some reason
    return computedColor;
  }
}

function resolveFont(name, fallback) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw ? raw : fallback;
}

let initialized = false;

async function renderMermaid() {
  // Support .mermaid class and language-mermaid in code blocks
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

  if (!initialized) {
    lib.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "loose",
      fontFamily: resolveFont("--font-monospace", "sans-serif"),
      themeVariables: {
        primaryColor: resolveColor("--color-accent", "#3b82f6"),
        primaryTextColor: resolveColor("--color-foreground", "#000"),
        primaryBorderColor: resolveColor("--color-border", "#ccc"),
        lineColor: resolveColor("--color-border", "#ccc"),
        background: resolveColor("--color-background", "#fff"),
        mainBkg: resolveColor("--color-background"),
        textColor: resolveColor("--color-foreground", "#000"),
      },
    });
    initialized = true;
  }

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    block.setAttribute("data-mermaid-processed", "true");

    // Clean up "smart" characters corrupted by typography rules or editors
    let code = (block.textContent || "")
      .trim()
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/—>/g, "-->")
      .replace(/—/g, "-");

    if (!code) continue;

    try {
      const { svg } = await lib.render(`mmd-${Date.now()}-${i}`, code);
      const container = document.createElement("div");
      container.className = "mermaid-rendered";
      container.innerHTML = svg;

      // Replace the block (and its pre wrapper if it exists)
      const pre = block.closest("pre");
      const target = pre || block;
      target.replaceWith(container);
    } catch (err) {
      console.error("[Mermaid] Render error:", err);
    }
  }
}

export const init = renderMermaid;
export const refresh = renderMermaid;
