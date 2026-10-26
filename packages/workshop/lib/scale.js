/**
 * How a slider value becomes token writes. Pure, so each mapping is testable;
 * the panel applies the result with `applyVar`.
 */

/** @returns {Array<[token: string, value: string]>} */
export const scaleWrites = {
  fontSize: (rem) => [["--font-text-size", `${rem}rem`]],
  lineHeight: (v) => [
    ["--density", String(v)],
    ["--line-height", String(v)],
  ],
  ratio: (v) => [
    ["--ratio", String(v)],
    ["--optical-ratio", String(v)],
  ],
  pageGap: (multiple) => [["--page-padding", `calc(var(--space) * ${multiple})`]],
  rhythm: (v) => [["--rhythm-block-scale", String(v)]],
  radius: (multiple) => [["--radius", `calc(var(--space) * ${multiple})`]],
};

/** The viewport's named breakpoint. */
export function breakpointName(width) {
  if (width < 640) return "Mobile";
  if (width < 768) return "Small";
  if (width < 1024) return "Medium";
  if (width < 1280) return "Large";
  return "X-Large";
}
