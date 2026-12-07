/**
 * Math Module — KaTeX Client Initializer
 *
 * Standalone module that detects and renders mathematical notation.
 * Decoupled from the markdown renderer.
 */

import "katex/dist/katex.min.css";

const RENDER_CONFIG = {
  delimiters: [
    { left: "$$", right: "$$", display: true },
    { left: "$", right: "$", display: false },
    { left: "\\[", right: "\\]", display: true },
    { left: "\\(", right: "\\)", display: false },
  ],
  throwOnError: false,
  trust: false,
};

/** Quick check — does the page contain anything that looks like math? */
function pageHasMath() {
  const scope = document.querySelector("main") || document.body;
  const text = scope.textContent || "";
  if (text.includes("$$")) return true;
  if (/\$[^$\n]+\$/.test(text)) return true;
  if (text.includes("\\(") || text.includes("\\[")) return true;
  const markers = ["\\frac", "\\sum", "\\int", "\\sqrt", "\\alpha", "\\beta"];
  return markers.some((m) => text.includes(m));
}

let renderMathInElementFn = null;
let isProcessing = false;

/** Dynamically load KaTeX + auto-render, then render math in the page. */
async function renderMath() {
  if (isProcessing || !pageHasMath()) return;
  isProcessing = true;

  if (!renderMathInElementFn) {
    try {
      const mod = await import("katex/contrib/auto-render");
      renderMathInElementFn = mod.default ?? mod;
    } catch (err) {
      console.error("[Math] Failed to load KaTeX:", err);
      isProcessing = false;
      return;
    }
  }

  if (typeof renderMathInElementFn === "function") {
    const scope = document.querySelector("main") || document.body;
    renderMathInElementFn(scope, RENDER_CONFIG);
  }
  isProcessing = false;
}

export const init = renderMath;
export const refresh = renderMath;
