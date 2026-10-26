/**
 * The token inspector: point at a block and read its spacing and type as tokens.
 *
 * A token is found by value, not by name: every `--space-*`, `--scale-*`, `--gap`,
 * `--radius*` and `--stroke*` declared in a readable stylesheet is resolved once to pixels
 * on a probe, and a computed value that equals one of them is named after it.
 */

const FAMILIES = /^--(space|scale|gap|radius|stroke|page-padding)/;
const px = (value) => parseFloat(value) || 0;
const round = (value) => Math.round(value * 100) / 100;

function declaredNames(sheets) {
  const names = new Set();
  const read = (rules) => {
    for (const rule of rules ?? []) {
      if (rule.style) for (const name of rule.style) if (FAMILIES.test(name)) names.add(name);
      if (rule.cssRules) read(rule.cssRules);
    }
  };
  for (const sheet of sheets) {
    try {
      read(sheet.cssRules);
    } catch {} // a stylesheet from another origin cannot be read
  }
  return names;
}

/** Resolve the declared tokens to px: `Map<px, name[]>`. */
export function buildTokenMap(doc, host) {
  const probe = doc.createElement("i");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;height:0;border:0;padding:0";
  host.append(probe);
  const map = new Map();
  for (const name of declaredNames(doc.styleSheets)) {
    probe.style.width = `var(${name})`;
    const size = Math.round(px(getComputedStyle(probe).width) * 100) / 100;
    if (!size) continue;
    if (!map.has(size)) map.set(size, []);
    map.get(size).push(name);
  }
  probe.remove();
  return map;
}

const nameOf = (map, size) => {
  const names = map.get(Math.round(size * 100) / 100);
  return names ? ` = ${names.slice(0, 2).join(" · ")}` : "";
};

const sides = (style, prefix, suffix = "") => ["Top", "Right", "Bottom", "Left"].map((side) => px(style[`${prefix}${side}${suffix}`]));

function describeBox(label, values, map) {
  if (values.every((value) => value === 0)) return null;
  const [t, r, b, l] = values.map(round);
  if (t === r && r === b && b === l) return `${label} ${t}px${nameOf(map, t)}`;
  const distinct = [...new Set(values.filter(Boolean))];
  const named = distinct.map((value) => `${round(value)}px${nameOf(map, value)}`).join(", ");
  return `${label} ${t} ${r} ${b} ${l}  (${named})`;
}

/** What to say about an element: a few lines of text. */
export function describeElement(el, map) {
  const style = getComputedStyle(el);
  const tag = el.localName + (typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).join(".")}` : "");
  const rect = el.getBoundingClientRect();
  const lines = [`${tag}  ${Math.round(rect.width)}×${Math.round(rect.height)}`];
  const margin = describeBox("margin ", sides(style, "margin"), map);
  const padding = describeBox("padding", sides(style, "padding"), map);
  if (margin) lines.push(margin);
  if (padding) lines.push(padding);
  const gap = px(style.rowGap);
  if (gap) lines.push(`gap     ${round(gap)}px${nameOf(map, gap)}`);
  const size = px(style.fontSize);
  const leading = px(style.lineHeight);
  lines.push(`type    ${round(size)}px${nameOf(map, size)} / ${leading ? `${round(leading)}px` : "normal"}`);
  return lines.join("\n");
}

/**
 * The margin and padding of an element as two rings, in viewport coordinates: a box and the
 * border widths that turn it into a ring (a bordered `border-box` div draws them exactly).
 */
export function boxRings(el) {
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const [mt, mr, mb, ml] = sides(style, "margin");
  const [pt, pr, pb, pl] = sides(style, "padding");
  return {
    margin: { box: { left: rect.left - ml, top: rect.top - mt, width: rect.width + ml + mr, height: rect.height + mt + mb }, widths: [mt, mr, mb, ml] },
    padding: { box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, widths: [pt, pr, pb, pl] },
  };
}
