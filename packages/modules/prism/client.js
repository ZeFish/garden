// Prism Module Client Entrypoint
// Loads Prism.js and Prism Autoloader from CDN and highlights code blocks on every page change.

const PRISM_JS = "https://cdn.jsdelivr.net/npm/prismjs@1.30.0/prism.min.js";
const PRISM_AUTOLOADER =
  "https://cdn.jsdelivr.net/npm/prismjs@1.30.0/plugins/autoloader/prism-autoloader.min.js";

function loadScript(src, attr) {
  return new Promise((resolve) => {
    if (document.querySelector(`script[data-prism-${attr}]`)) {
      // Already present, wait for load if not loaded
      const script = document.querySelector(`script[data-prism-${attr}]`);
      if (script.dataset.loaded) return resolve();
      script.addEventListener("load", resolve);
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.setAttribute(`data-prism-${attr}`, "true");
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    document.body.appendChild(script);
  });
}

async function loadPrismAssets() {
  await loadScript(PRISM_JS, "core");
  await loadScript(PRISM_AUTOLOADER, "autoloader");
}

function highlightAll() {
  if (window.Prism && typeof window.Prism.highlightAll === "function") {
    window.Prism.highlightAll();
  }
}

async function initPrism() {
  await loadPrismAssets();
  highlightAll();
}

if (typeof window !== "undefined") {
  initPrism();
  document.addEventListener("astro:after-swap", initPrism);
}
