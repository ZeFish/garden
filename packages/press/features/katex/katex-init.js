/**
 * KaTeX Client Initializer
 *
 * Self-contained script loaded via the module `scripts` pipeline.
 * - Detects math delimiters on the page ($...$, $$...$$, \[...\], \(...\))
 * - Dynamically loads KaTeX CSS + JS from CDN (only when math exists)
 * - Renders math client-side via auto-render
 * - Re-runs on Astro view-transition page swaps
 *
 * @module press-math
 */

const KATEX_VERSION = "0.16.9";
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
  // Scan only the main content area to avoid serializing the entire DOM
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
      // Script tag exists — if it's already loaded, resolve immediately.
      // Otherwise, wait for its load/error events.
      if (existing.dataset.loaded) {
        resolve();
      } else {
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

/** Dynamically load KaTeX + auto-render, then render math in the page. */
async function renderMath() {
  if (!pageHasMath()) return;

  ensureStylesheet();

  if (!loaded) {
    try {
      await loadScript(`${KATEX_CDN}/katex.min.js`);
      await loadScript(`${KATEX_CDN}/contrib/auto-render.min.js`);
      loaded = true;
    } catch (err) {
      console.error("[KaTeX] Failed to load library from CDN:", err);
      return;
    }
  }

  // The UMD build of auto-render sets window.renderMathInElement.
  // In an ES module context (strict mode), bare `renderMathInElement` is
  // not in scope — always access it via `window`.
  const render = window.renderMathInElement;
  if (typeof render === "function") {
    render(document.body, RENDER_CONFIG);
  } else {
    console.error("[KaTeX] renderMathInElement not available after loading.");
  }
}

// --- Bootstrap ---------------------------------------------------------------
document.addEventListener("astro:page-load", renderMath);
