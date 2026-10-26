/**
 * The layout debug layer: one switch, shared.
 *
 * The layer is a class on <html> (`.stnd-debug`, styled in @stnd/styles). Three things flip
 * it — the Workshop, the Astro dev toolbar button, and the `::debug` palette entry — so the
 * class is the single source of truth, its on/off state is remembered for the tab under one
 * key, and every change is announced as `stnd:debug-layer` so each switch can follow the
 * others.
 */

const CLASS = "stnd-debug";
const KEY = "stnd-debug-mode"; // the dev toolbar has always used this one
export const DEBUG_EVENT = "stnd:debug-layer";

export const isDebugLayerOn = () => typeof document !== "undefined" && document.documentElement.classList.contains(CLASS);

/** Turn the layer on or off, remember it for this tab, and tell the other switches. */
export function setDebugLayer(on) {
  document.documentElement.classList.toggle(CLASS, on);
  try {
    sessionStorage.setItem(KEY, String(on));
  } catch {}
  window.dispatchEvent(new CustomEvent(DEBUG_EVENT, { detail: { on } }));
  return on;
}

/** Put the layer back as this tab left it (after a load, or a page swap). Never turns it off. */
export function restoreDebugLayer() {
  try {
    if (sessionStorage.getItem(KEY) === "true") document.documentElement.classList.add(CLASS);
  } catch {}
  return isDebugLayerOn();
}

/** Follow the layer from another switch; returns the unsubscribe function. */
export function onDebugLayer(handler) {
  const listener = (event) => handler(event.detail.on);
  window.addEventListener(DEBUG_EVENT, listener);
  return () => window.removeEventListener(DEBUG_EVENT, listener);
}
