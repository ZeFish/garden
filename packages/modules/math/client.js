/**
 * Math Module — KaTeX Client Initializer
 *
 * Standalone module that detects and renders mathematical notation.
 * Decoupled from the markdown renderer.
 */

const KATEX_VERSION = "0.16.32";
const KATEX_CDN = `https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist`;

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

/** Inject the KaTeX stylesheet (idempotent) */
function ensureStylesheet() {
  if (document.querySelector(`link[href*="katex@${KATEX_VERSION}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `${KATEX_CDN}/katex.min.css`;
  document.head.appendChild(link);
}

/** Load a script via <script> tag, returns a promise (idempotent) */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) resolve();
      else {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () =>
          reject(new Error(`Failed to load ${src}`)),
        );
      }
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => {
      s.dataset.loaded = "1";
      resolve();
    };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

let loaded = false;
let isProcessing = false;

/** Dynamically load KaTeX + auto-render, then render math in the page. */
async function renderMath() {
  if (isProcessing || !pageHasMath()) return;
  isProcessing = true;

  ensureStylesheet();

  if (!loaded) {
    try {
      await loadScript(`${KATEX_CDN}/katex.min.js`);
      await loadScript(`${KATEX_CDN}/contrib/auto-render.min.js`);
      loaded = true;
    } catch (err) {
      console.error("[Math] Failed to load KaTeX:", err);
      isProcessing = false; // Ensure processing flag is reset on error
      return;
    }
  }

  const render = window.renderMathInElement;
  if (typeof render === "function") {
    const scope = document.querySelector("main") || document.body;
    render(scope, RENDER_CONFIG);
  }
  isProcessing = false;
}

export const init = renderMath;
export const refresh = renderMath;
