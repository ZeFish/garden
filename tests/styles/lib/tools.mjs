/**
 * Shared tooling for the style tests that need the real CSS: compile the framework and
 * the themes, and drive a browser.
 *
 * conformance.test.mjs checks the model (the yaml, the sources). These check what the
 * browser actually resolves, which is what a person sees.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const need = (pkg, from) => createRequire(path.join(ROOT, from, "package.json"))(pkg);

/** Compile packages/styles/standard.scss and every theme to plain CSS strings. */
export function buildCss() {
  const sass = need("sass", "packages/styles");
  const loadPaths = [path.join(ROOT, "packages/styles"), ROOT];
  const opts = { loadPaths, style: "expanded", silenceDeprecations: ["import", "global-builtin", "mixed-decls", "color-functions"], quietDeps: true, logger: sass.Logger.silent };
  const standard = sass.compile(path.join(ROOT, "packages/styles/standard.scss"), opts).css;
  const themes = {};
  const dir = path.join(ROOT, "packages/themes");
  for (const name of fs.readdirSync(dir).sort()) {
    const file = path.join(dir, name, `${name}.scss`);
    if (!name.startsWith("_") && fs.existsSync(file)) themes[name] = sass.compile(file, opts).css;
  }
  return { standard, themes };
}

/** Every colour, shadow and border token a stylesheet declares (private `--_x` ones excluded). */
export function tokenNames(...sheets) {
  const names = new Set();
  for (const css of sheets) {
    for (const m of css.matchAll(/(--(?:color|shadow|border|panel|pane)[a-zA-Z0-9-]*)\s*:/g)) names.add(m[1]);
  }
  return [...names].filter((t) => !/^--color-(base|h\d|interactive|scheme)/.test(t)).sort();
}

/** A seed is a per-scheme input (`--color-light-*` / `--color-dark-*`); a role is what components read. */
export const isRole = (t) => t.startsWith("--color-") && !/^--color-(light|dark)-/.test(t);

/** Launch Chrome (or a bundled Chromium); null when there is none, so tests can skip. */
export async function launchBrowser() {
  let chromium;
  try {
    ({ chromium } = need("@playwright/test", "packages/core"));
  } catch {
    return null;
  }
  for (const opts of [{ channel: "chrome" }, {}]) {
    try {
      return await chromium.launch(opts);
    } catch {
      /* try the next one */
    }
  }
  return null;
}

/** Page for one theme: the framework, the theme, and a probe element in each place a scheme can come from. */
export function pageHtml(standard, themeCss, theme) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${standard}</style><style id="theme-css">${themeCss}</style>
<style>*,*::before,*::after{transition:none !important;animation:none !important}</style></head>
<body><i id="root-probe"></i>
<div id="nested" data-theme="${theme}"><i class="p"></i></div>
<div id="td" class="theme-dark"><i class="p"></i></div>
<div id="tl" class="theme-light"><i class="p"></i></div>
<div id="iv" class="inverse"><i class="p"></i></div></body></html>`;
}

/** Swap the theme on a page built by pageHtml(): the framework's CSS is parsed once, only the theme's again. */
export function setTheme(page, themeCss) {
  return page.evaluate((css) => { document.getElementById("theme-css").textContent = css; }, themeCss);
}

/**
 * Runs inside the page: the resolved colour of each token in each context.
 * A token is read by painting it as a background, so what comes back is what is drawn.
 */
export function readContexts(page, { tokens, theme, want }) {
  return page.evaluate(
    ({ tokens, theme, want }) => {
      const root = document.documentElement;
      const paint = (el, t) => {
        el.style.cssText = `background-color:var(${t});display:block;width:1px;height:1px`;
        return getComputedStyle(el).backgroundColor;
      };
      const out = {};
      // Only the contexts asked for: each one costs a style recalculation per token.
      const put = (name, el) => {
        if (!want || want.includes(name)) out[name] = Object.fromEntries(tokens.map((t) => [t, paint(el, t)]));
      };
      document.getElementById("nested").setAttribute("data-theme", theme);
      for (const [name, mode] of [["system", null], ["forced-light", "light"], ["forced-dark", "dark"]]) {
        root.removeAttribute("data-color-mode");
        root.setAttribute("data-theme", theme);
        if (mode) root.setAttribute("data-color-mode", mode);
        put(name, document.getElementById("root-probe"));
        put(`${name} · nested [data-theme]`, document.querySelector("#nested .p"));
        put(`${name} · .theme-dark`, document.querySelector("#td .p"));
        put(`${name} · .theme-light`, document.querySelector("#tl .p"));
        put(`${name} · .inverse`, document.querySelector("#iv .p"));
      }
      return out;
    },
    { tokens, theme, want },
  );
}
