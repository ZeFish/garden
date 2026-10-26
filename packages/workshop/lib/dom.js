/**
 * DOM helpers for reading and overriding the page's design tokens.
 * Stateless: callers (the panel) own what has been modified.
 */

/** The element carrying the page's active theme tokens. */
export function themeTarget() {
  if (typeof document === "undefined") return null;
  const { documentElement: html, body } = document;
  if (html.hasAttribute("data-theme")) return html;
  if (body?.hasAttribute("data-theme")) return body;
  return html;
}

/** Read a CSS custom property, resolving one level of var(). */
export function readVar(token, el) {
  if (typeof document === "undefined") return "";
  const style = getComputedStyle(el || themeTarget() || document.documentElement);
  const raw = style.getPropertyValue(token).trim();
  if (!raw) return "";
  const alias = raw.match(/^var\(--([\w-]+)\)$/);
  return alias ? style.getPropertyValue(`--${alias[1]}`).trim() : raw;
}

/** Override a token inline (on the root, and on <body> when that is where the theme lives). */
export function applyVar(token, value) {
  document.documentElement.style.setProperty(token, value);
  if (document.body?.hasAttribute("data-theme")) document.body.style.setProperty(token, value);
}

export function clearVar(token) {
  document.documentElement.style.removeProperty(token);
  if (document.body?.hasAttribute("data-theme")) document.body.style.removeProperty(token);
}

/** Resolve a CSS length (var, calc, unit) to pixels. */
export function resolvePx(value) {
  if (typeof document === "undefined" || !value) return 0;
  try {
    const probe = document.createElement("div");
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.width = value;
    document.body.appendChild(probe);
    const px = parseFloat(getComputedStyle(probe).width);
    probe.remove();
    return Number.isNaN(px) ? 0 : px;
  } catch {
    return 0;
  }
}

/** "light" or "dark": what the page is showing right now. */
export function detectScheme() {
  if (typeof document === "undefined") return "light";
  const { documentElement: html, body } = document;
  const mode = html.getAttribute("data-color-mode") || body?.getAttribute("data-color-mode");
  if (mode === "dark" || mode === "light") return mode;
  if (html.classList.contains("theme-dark") || body?.classList.contains("theme-dark")) return "dark";
  if (html.classList.contains("theme-light") || body?.classList.contains("theme-light")) return "light";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
