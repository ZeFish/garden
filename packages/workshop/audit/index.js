/**
 * The measuring half of the debug layer: finds what the stylesheet cannot (a block off the
 * baseline grid, an element wider than the window, a one-word last line…) and draws one
 * marker per finding into `.stnd-debug-audit`, in document coordinates. Loaded by ./debug.js
 * only while the layer is on. Which guides run is read from `data-debug-off` on <html>.
 */
import {
  baselineUnit,
  findMeasure,
  findOffBaseline,
  findOffGrid,
  findOverflow,
  findRunts,
} from "./checks.js";
import { boxRings, buildTokenMap, describeElement } from "./tokens.js";

const OFF_ATTR = "data-debug-off";
const CLASS = "stnd-debug-audit";

const html = () => document.documentElement;
const muted = () => new Set((html().getAttribute(OFF_ATTR) ?? "").split(/\s+/));

let overlay = null;
let markers = null; // the findings' container
let hover = null; // the token inspector's container
let tokenMap = null;
let observer = null;
let frame = 0;
let hoverFrame = 0;
let lastTarget = null;

function ensureOverlay() {
  if (overlay?.isConnected) return;
  overlay = document.createElement("div");
  overlay.className = CLASS;
  overlay.setAttribute("aria-hidden", "true");
  markers = document.createElement("div");
  hover = document.createElement("div");
  overlay.append(markers, hover);
  html().append(overlay);
}

function place(node, box) {
  const origin = html().getBoundingClientRect();
  Object.assign(node.style, {
    left: `${box.left - origin.left}px`,
    top: `${box.top - origin.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
}

function mark(finding) {
  const node = document.createElement("i");
  node.dataset.kind = finding.kind;
  node.dataset.tone = finding.tone;
  node.dataset.label = finding.label;
  place(node, finding.rect);
  if (finding.edge === "bottom") node.dataset.edge = "bottom"; // the marker is the line the block ends on
  return node;
}

/** Measure the page and redraw every marker, now. */
export function measureNow() {
  frame = 0;
  if (!overlay?.isConnected) return;
  const off = muted();
  const findings = [];
  const unit = baselineUnit(document);
  const originTop = html().getBoundingClientRect().top;
  const inOverlay = (el) => el === overlay;

  if (!off.has("snap")) findings.push(...findOffBaseline(document, unit, originTop));
  if (!off.has("offgrid")) findings.push(...findOffGrid(document));
  if (!off.has("overflow")) findings.push(...findOverflow(document, inOverlay));
  if (!off.has("measure")) findings.push(...findMeasure(document));
  if (!off.has("runts")) findings.push(...findRunts(document));

  markers.replaceChildren(...findings.map(mark));
  if (off.has("tokens")) clearHover();
}

/** Measure soon, once, however many things changed. */
export function refresh() {
  if (!overlay?.isConnected || frame) return;
  frame = requestAnimationFrame(measureNow);
}

// ── Token inspector ────────────────────────────────────────────

function clearHover() {
  lastTarget = null;
  hover?.replaceChildren();
}

function ring(kind, { box, widths }) {
  const node = document.createElement("i");
  node.dataset.kind = kind;
  place(node, box);
  Object.assign(node.style, {
    borderStyle: "solid",
    borderWidth: widths.map((w) => `${w}px`).join(" "),
  });
  return node;
}

function showTip(target, x, y) {
  tokenMap ??= buildTokenMap(document, overlay);
  const rings = boxRings(target);
  const tip = document.createElement("div");
  tip.className = "stnd-debug-tip";
  tip.textContent = describeElement(target, tokenMap);
  hover.replaceChildren(ring("margin", rings.margin), ring("padding", rings.padding), tip);
  const room = 16;
  tip.style.left = `${Math.min(x + room, innerWidth - 360)}px`;
  tip.style.top = `${Math.min(y + room, innerHeight - 120)}px`;
}

function onPointerMove(event) {
  if (muted().has("tokens") || hoverFrame) return;
  const { clientX: x, clientY: y } = event;
  hoverFrame = requestAnimationFrame(() => {
    hoverFrame = 0;
    const target = document.elementFromPoint(x, y);
    if (!target || target === html() || overlay.contains(target)) return clearHover();
    if (target === lastTarget) return;
    lastTarget = target;
    showTip(target, x, y);
  });
}

// ── Lifecycle ──────────────────────────────────────────────────

const listeners = [
  ["resize", refresh],
  ["load", refresh],
  ["pointermove", onPointerMove],
];

export function start() {
  ensureOverlay();
  if (!observer) {
    observer = new MutationObserver((records) => {
      if (records.every((record) => overlay.contains(record.target) || record.target === html())) return;
      refresh();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    for (const [type, handler] of listeners) window.addEventListener(type, handler, { passive: true });
    document.fonts?.ready.then(refresh);
  }
  tokenMap = null;
  refresh();
}

export function stop() {
  observer?.disconnect();
  observer = null;
  for (const [type, handler] of listeners) window.removeEventListener(type, handler);
  cancelAnimationFrame(frame);
  cancelAnimationFrame(hoverFrame);
  frame = hoverFrame = 0;
  overlay?.remove();
  overlay = markers = hover = tokenMap = lastTarget = null;
}
