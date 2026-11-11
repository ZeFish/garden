"use strict";

// The Standard Garden mark: four squares, two rows of two — rows in a garden,
// and the colon of `::`. Square, sharp, equal (Helvetica draws its dots that
// way), so the same shape reads as the brand everywhere it appears.
//
// The squares also carry the state of a note: filled squares are planted,
// outlined ones are not yet. Colour says the same thing again (see
// publish-status/states.js), so the signal never rests on colour alone.
//
// Proportions are Fibonacci: a square of 8, a gap of 5, so 8 + 5 + 8 = 21 and
// the squares sit at 0 and 13. The gap follows the size of the square (about
// 1 : 1.6, the golden ratio), not a number picked by eye. Geometry mirrors
// packages/icon/icons/stnd/*.svg. Obsidian wants icon bodies on a 100 grid,
// hence the scale.

const SQUARES = [
  [0, 0], // top-left
  [13, 0], // top-right
  [0, 13], // bottom-left
  [13, 13], // bottom-right
];

const SCALE = 78 / 21;
const OFFSET = (100 - 21 * SCALE) / 2;

function wrapGrid(body) {
  return `<g transform="translate(${OFFSET} ${OFFSET}) scale(${SCALE})">${body}</g>`;
}

function square([x, y], filled) {
  return filled
    ? `<rect x="${x}" y="${y}" width="8" height="8" rx="1.2" ry="1.2" fill="currentColor" stroke="none"/>`
    : `<rect x="${x + 1}" y="${y + 1}" width="6" height="6" rx="0.8" ry="0.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
}

function icon(pattern) {
  const body = SQUARES.map((s, i) => square(s, !!pattern[i])).join("");
  return wrapGrid(body);
}

// id → which squares are filled (TL, TR, BL, BR)
const ICONS = {
  "stnd-garden": [1, 1, 1, 1], // the mark; published and in sync
  "stnd-garden-local": [0, 0, 0, 0], // only in the vault
  "stnd-garden-queued": [1, 1, 0, 0], // marked, goes at the next sync
  "stnd-garden-changed": [1, 1, 1, 0], // edited since it was published
  "stnd-garden-outdated": [0, 1, 1, 1], // the online copy is newer
  "stnd-garden-unpublished": [1, 0, 0, 1], // switched off, still live online
};

// The loader: the same four squares, planted one after the other clockwise
// (the animation lives in panel/styles.css, on .stnd-loader-sq).
function loaderIcon() {
  const body = [0, 1, 3, 2] // TL, TR, BR, BL
    .map((i) => {
      const [x, y] = SQUARES[i];
      return `<rect class="stnd-loader-sq" x="${x}" y="${y}" width="8" height="8" rx="1.2" ry="1.2" fill="currentColor" stroke="none"/>`;
    })
    .join("");
  return wrapGrid(body);
}

function registerBrandIcons(addIcon) {
  for (const [id, pattern] of Object.entries(ICONS)) addIcon(id, icon(pattern));
  addIcon("stnd-garden-loading", loaderIcon());
}

module.exports = { registerBrandIcons, ICONS };
