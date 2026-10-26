/**
 * The design tokens the Workshop edits — defined once, grouped by what they are.
 * (They used to be three separate hand-copied lists: defaults, copy-to-CSS, reset.)
 */

export const COLOR_TOKENS = [
  "--color-light-background",
  "--color-light-foreground",
  "--color-dark-background",
  "--color-dark-foreground",
  "--color-light-accent",
  "--color-dark-accent",
];

export const FONT_TOKENS = ["--font-text", "--font-header", "--font-interface", "--font-monospace"];

export const SCALE_TOKENS = [
  "--font-text-size",
  "--density",
  "--ratio",
  "--optical-ratio",
  "--page-padding",
  "--reading-width",
  "--rhythm-block-scale",
  "--radius",
  "--page-max-width",
  "--radius-sm",
  "--radius-lg",
  "--stroke-width",
  "--duration-fast",
  "--duration-standard",
  "--duration-slow",
];

/** Every token the panel can override: what "copy CSS" exports and "defaults" remembers. */
export const EDITABLE_TOKENS = [...COLOR_TOKENS, ...FONT_TOKENS, ...SCALE_TOKENS];

/** Everything a theme change must clear so the new theme's cascade wins (superseded aliases included). */
export const RESET_TOKENS = [...EDITABLE_TOKENS, "--font-size", "--line-height", "--rhythm-gap-new-line"];

/** The colour seed tokens for one scheme. */
export function seedTokens(scheme) {
  const s = scheme === "dark" ? "dark" : "light";
  return {
    bg: `--color-${s}-background`,
    fg: `--color-${s}-foreground`,
    accent: `--color-${s}-accent`,
  };
}
