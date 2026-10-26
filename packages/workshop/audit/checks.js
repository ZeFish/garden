/**
 * The measurements behind the debug layer's script guides. Pure where it can be (numbers in,
 * a verdict out), so the rules are tested without a layout engine; the few DOM readers sit
 * at the bottom and return plain findings: `{ el | rect, kind, tone, label }`.
 */

export const MEASURE_MIN = 45; // characters per line, the comfortable range
export const MEASURE_MAX = 75;
const TOLERANCE = 1; // px

// ── Rules (pure) ───────────────────────────────────────────────

/** How far `top` sits from the nearest baseline line, in px: 0 is on it, the sign says which way. */
export function baselineOffset(top, unit) {
  if (!(unit > 0)) return 0;
  const rest = ((top % unit) + unit) % unit;
  return rest > unit / 2 ? rest - unit : rest;
}

/** The left and right edges of a grid's columns, from its resolved track sizes. */
export function columnEdges(tracks, gap, origin = 0) {
  const starts = [];
  const ends = [];
  let x = origin;
  for (const width of tracks) {
    starts.push(x);
    ends.push(x + width);
    x += width + gap;
  }
  return { starts, ends };
}

const near = (value, list) => list.some((edge) => Math.abs(edge - value) <= TOLERANCE);

/** Does a box start on a column's left edge and end on a column's right edge? */
export function onColumns(left, right, edges) {
  return near(left, edges.starts) && near(right, edges.ends);
}

/** Characters per line for a block of `width` px set in a font averaging `charWidth` px. */
export const charsPerLine = (width, charWidth) => (charWidth > 0 ? width / charWidth : 0);

/** ok within 45–75; warn within 15% of that; bad beyond; low is shorter than comfortable. */
export function classifyMeasure(cpl) {
  if (cpl >= MEASURE_MIN && cpl <= MEASURE_MAX) return "ok";
  if (cpl < MEASURE_MIN) return cpl >= MEASURE_MIN * 0.85 ? "warn" : "low";
  return cpl <= MEASURE_MAX * 1.15 ? "warn" : "bad";
}

/** A runt: the last word has a line to itself. `tops` are the tops of the last two words. */
export function isRunt(prevTop, lastTop, lineHeight) {
  return lastTop - prevTop > Math.max(2, lineHeight * 0.5);
}

// ── Readers (DOM) ──────────────────────────────────────────────

const px = (value) => parseFloat(value) || 0;

/** The root line height, the unit of the baseline grid (`1rlh`). */
export function baselineUnit(doc = document) {
  return px(getComputedStyle(doc.documentElement).lineHeight);
}

const visible = (rect) => rect.width > 0 || rect.height > 0;

/** Which edge of a block is meant to sit on a grid line: the baseline of trimmed text, else the top. */
export const snapEdge = (textBoxTrim) => (/\b(trim-end|trim-both)\b/.test(textBoxTrim ?? "") ? "bottom" : "top");

/** Blocks whose baseline (trimmed text) or top edge is off the baseline grid. `originTop` is the page's top, where the grid starts. */
export function findOffBaseline(doc, unit, originTop) {
  if (!(unit > 0)) return [];
  const found = [];
  for (const el of doc.querySelectorAll(":is(.rhythm, .prose) > *")) {
    const rect = el.getBoundingClientRect();
    if (!visible(rect)) continue;
    const edge = snapEdge(getComputedStyle(el).textBoxTrim);
    const offset = baselineOffset(rect[edge] - originTop, unit);
    if (Math.abs(offset) <= TOLERANCE) continue;
    const word = edge === "bottom" ? "baseline" : "top";
    found.push({ kind: "snap", tone: "bad", rect, edge, label: `${word} ${offset > 0 ? "+" : ""}${offset.toFixed(1)}px` });
  }
  return found;
}

/** Children of a grid that do not start and end on a column edge. */
export function findOffGrid(doc) {
  const found = [];
  for (const grid of doc.querySelectorAll('[class*="grid"]')) {
    const style = getComputedStyle(grid);
    if (style.display !== "grid") continue;
    const tracks = style.gridTemplateColumns.split(/\s+/).map(px).filter((width) => width > 0);
    if (tracks.length < 2) continue;
    const box = grid.getBoundingClientRect();
    const origin = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
    const edges = columnEdges(tracks, px(style.columnGap), origin);
    for (const item of grid.children) {
      if (getComputedStyle(item).position === "absolute") continue;
      const rect = item.getBoundingClientRect();
      if (!visible(rect) || onColumns(rect.left, rect.right, edges)) continue;
      found.push({ kind: "offgrid", tone: "bad", rect, label: "off grid" });
    }
  }
  return found;
}

/** The outermost elements that stick out of the window sideways, ignoring what a scroller clips. */
export function findOverflow(doc, skip) {
  const view = doc.documentElement.clientWidth;
  const found = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT, {
    acceptNode(el) {
      if (skip?.(el)) return NodeFilter.FILTER_REJECT;
      const rect = el.getBoundingClientRect();
      if (!visible(rect)) return NodeFilter.FILTER_SKIP;
      if (rect.right > view + TOLERANCE || rect.left < -TOLERANCE) {
        found.push({ kind: "overflow", tone: "bad", rect, label: `${Math.round(rect.right - view)}px past` });
        return NodeFilter.FILTER_REJECT;
      }
      return getComputedStyle(el).overflowX === "visible" ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode());
  return found;
}

let canvas;
function averageChar(el, text) {
  const style = getComputedStyle(el);
  const context = (canvas ??= document.createElement("canvas")).getContext?.("2d");
  if (!context || !text) return px(style.fontSize) * 0.5;
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return context.measureText(text).width / text.length;
}

/** Characters per line for the paragraphs that fill at least one line. */
export function findMeasure(doc) {
  const found = [];
  for (const el of doc.querySelectorAll(":is(.prose, .rhythm) :is(p, li, blockquote, dd)")) {
    const rect = el.getBoundingClientRect();
    if (!visible(rect)) continue;
    const style = getComputedStyle(el);
    const width = rect.width - px(style.paddingLeft) - px(style.paddingRight);
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
    const char = averageChar(el, text);
    if (!text || text.length * char < width * 0.9) continue; // never filled a line
    const cpl = charsPerLine(width, char);
    found.push({ kind: "measure", tone: classifyMeasure(cpl), rect, label: `${Math.round(cpl)} ch` });
  }
  return found;
}

/** The last two words of an element, as ranges. */
function lastWords(el) {
  const words = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const match of node.data.matchAll(/\S+/g)) {
      words.push([node, match.index, match.index + match[0].length]);
      if (words.length > 2) words.shift();
    }
  }
  return words.map(([node, start, end]) => {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    return range;
  });
}

/** Paragraphs and headings whose last line is one word. */
export function findRunts(doc) {
  const found = [];
  for (const el of doc.querySelectorAll(":is(.prose, .rhythm) :is(p, li, blockquote, dd, figcaption, h1, h2, h3, h4, h5, h6)")) {
    const [prev, last] = lastWords(el);
    if (!prev || !last) continue;
    const a = prev.getClientRects()[0];
    const b = last.getClientRects()[0];
    if (!a || !b) continue;
    const lineHeight = px(getComputedStyle(el).lineHeight) || b.height;
    if (isRunt(a.top, b.top, lineHeight)) found.push({ kind: "runt", tone: "note", rect: b, label: "runt" });
  }
  return found;
}
