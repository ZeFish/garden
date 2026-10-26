/**
 * The layout, shape and motion tokens the Layout tab edits. One row of data per slider;
 * the panel renders them and `readControl` / `controlWrite` do the unit work.
 *
 * `unit` is what the token is written in: "px", "rem" (relative to the root font size),
 * or "ms". Numbers that came from an expression (`clamp(...)`, `var(...)`) are read as the
 * browser resolves them, then written back as a plain value in the control's unit.
 */

export const LAYOUT_GROUPS = [
  { id: "page", title: "Page" },
  { id: "shape", title: "Shape" },
  { id: "motion", title: "Motion" },
];

export const LAYOUT_CONTROLS = [
  { id: "pageMax", group: "page", label: "Page width", token: "--page-max-width", unit: "px", min: 600, max: 2000, step: 20 },
  { id: "readingWidth", group: "page", label: "Reading width", token: "--reading-width", unit: "rem", min: 24, max: 64, step: 1 },
  { id: "radiusSm", group: "shape", label: "Radius small", token: "--radius-sm", unit: "px", min: 0, max: 16, step: 1 },
  { id: "radiusLg", group: "shape", label: "Radius large", token: "--radius-lg", unit: "px", min: 0, max: 32, step: 1 },
  { id: "stroke", group: "shape", label: "Stroke", token: "--stroke-width", unit: "px", min: 0, max: 4, step: 0.25 },
  { id: "durFast", group: "motion", label: "Fast", token: "--duration-fast", unit: "ms", min: 0, max: 1000, step: 25 },
  { id: "durStandard", group: "motion", label: "Standard", token: "--duration-standard", unit: "ms", min: 0, max: 2000, step: 25 },
  { id: "durSlow", group: "motion", label: "Slow", token: "--duration-slow", unit: "ms", min: 0, max: 3000, step: 50 },
];

/** A duration such as "350ms" or "0.35s", in milliseconds; null when it is neither. */
export function parseDuration(raw) {
  const match = String(raw ?? "").trim().match(/^(-?[\d.]+)(ms|s)$/);
  if (!match) return null;
  return match[2] === "s" ? parseFloat(match[1]) * 1000 : parseFloat(match[1]);
}

/** A resolved pixel length in the control's unit. */
export function fromPx(px, unit, rootPx = 16) {
  return unit === "rem" ? px / rootPx : px;
}

/** The token value to write for a slider position. */
export const controlWrite = (control, value) => `${value}${control.unit}`;

/** Clamp to the slider's own range, so a wild computed value cannot push the thumb off the rail. */
export const withinRange = (control, value) =>
  Number.isFinite(value) ? Math.min(control.max, Math.max(control.min, value)) : control.min;
