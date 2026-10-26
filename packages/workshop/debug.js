/**
 * The layout debug layer: one switch, shared.
 *
 * The layer is a class on <html> (`.stnd-debug`, styled in @stnd/styles). Three things flip
 * it — the Workshop, the Astro dev toolbar button, and the `::debug` palette entry — so the
 * class is the single source of truth, its on/off state is remembered for the tab under one
 * key, and every change is announced as `stnd:debug-layer` so each switch can follow the
 * others.
 *
 * The layer is made of guides (LAYERS). All are on by default; the muted ones are named in
 * `data-debug-off` on <html>, which is what the stylesheet reads. The guides that need
 * measuring are drawn by ./audit, loaded only while the layer is on.
 */

const CLASS = "stnd-debug";
const KEY = "stnd-debug-mode"; // the dev toolbar has always used this one
const OFF_KEY = "stnd-debug-off";
const OFF_ATTR = "data-debug-off";
export const DEBUG_EVENT = "stnd:debug-layer";

/** The guides of the layer, in the order the Workshop lists them. `script` ones are measured by ./audit. */
export const LAYERS = [
  { id: "baseline", label: "Baseline grid", hint: "One root line, over the whole page" },
  { id: "rhythm", label: "Rhythm", hint: "The gap between blocks, tagged by element" },
  { id: "columns", label: "Columns & gutters", hint: "Grid columns, gutters tinted, each child outlined" },
  { id: "type", label: "Type lines", hint: "Baseline, x-height and cap-height of the text" },
  { id: "margins", label: "Page margins", hint: "The page padding on both sides" },
  { id: "snap", label: "Baseline snap", hint: "Blocks whose top edge is off the baseline grid", script: true },
  { id: "offgrid", label: "Off-grid items", hint: "Grid children that miss a column edge", script: true },
  { id: "overflow", label: "Overflow", hint: "Elements wider than the window", script: true },
  { id: "measure", label: "Line length", hint: "Characters per line, green from 45 to 75", script: true },
  { id: "runts", label: "Runts", hint: "A last line that holds a single word", script: true },
  { id: "tokens", label: "Token inspector", hint: "Hover a block: its margin, padding, gap and type as tokens", script: true },
];

const IDS = new Set(LAYERS.map((layer) => layer.id));
const html = () => document.documentElement;

export const isDebugLayerOn = () => typeof document !== "undefined" && html().classList.contains(CLASS);

/** The guides that are muted right now. */
export function debugGuidesOff() {
  if (typeof document === "undefined") return [];
  return (html().getAttribute(OFF_ATTR) ?? "").split(/\s+/).filter((id) => IDS.has(id));
}

export const isGuideOn = (id) => !debugGuidesOff().includes(id);

let audit = null; // the measuring half, once loaded

/** Start or stop the measuring half to match the layer. */
async function syncAudit() {
  if (!isDebugLayerOn()) return audit?.stop();
  audit ??= await import("./audit/index.js");
  if (isDebugLayerOn()) audit.start();
}

function announce() {
  window.dispatchEvent(new CustomEvent(DEBUG_EVENT, { detail: { on: isDebugLayerOn(), off: debugGuidesOff() } }));
}

/** Turn the layer on or off, remember it for this tab, and tell the other switches. */
export function setDebugLayer(on) {
  html().classList.toggle(CLASS, on);
  try {
    sessionStorage.setItem(KEY, String(on));
  } catch {}
  syncAudit();
  announce();
  return on;
}

/** Mute or unmute one guide. */
export function setDebugGuide(id, on) {
  if (!IDS.has(id)) return isGuideOn(id);
  const off = new Set(debugGuidesOff());
  if (on) off.delete(id);
  else off.add(id);
  const value = [...off].join(" ");
  if (value) html().setAttribute(OFF_ATTR, value);
  else html().removeAttribute(OFF_ATTR);
  try {
    sessionStorage.setItem(OFF_KEY, value);
  } catch {}
  audit?.refresh();
  announce();
  return on;
}

/** Put the layer back as this tab left it (after a load, or a page swap). Never turns it off. */
export function restoreDebugLayer() {
  try {
    const off = sessionStorage.getItem(OFF_KEY);
    if (off) html().setAttribute(OFF_ATTR, off);
    if (sessionStorage.getItem(KEY) === "true") html().classList.add(CLASS);
  } catch {}
  syncAudit();
  return isDebugLayerOn();
}

/** Follow the layer from another switch; the handler gets (on, off). Returns the unsubscribe function. */
export function onDebugLayer(handler) {
  const listener = (event) => handler(event.detail.on, event.detail.off);
  window.addEventListener(DEBUG_EVENT, listener);
  return () => window.removeEventListener(DEBUG_EVENT, listener);
}
