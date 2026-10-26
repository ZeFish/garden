/**
 * The reading column's alignment. `.prose` centres its column; `.prose.left` hugs the left
 * edge. The Workshop can flip it on every `.prose` of the page, then put each one back as
 * the page had it: the first time an element is touched, its own `.left` is remembered.
 */

const own = new WeakMap(); // element → did the page give it `.left`?

export const proseElements = (doc = document) => [...doc.querySelectorAll(".prose")];

/** Put `.left` on every prose container, or take it off; `undefined` restores the page's own. */
export function applyProseLeft(on, doc = document) {
  for (const el of proseElements(doc)) {
    if (!own.has(el)) own.set(el, el.classList.contains("left"));
    el.classList.toggle("left", on === undefined ? own.get(el) : on);
  }
}

/** Is any prose container left-aligned right now? */
export const isProseLeft = (doc = document) => proseElements(doc).some((el) => el.classList.contains("left"));
