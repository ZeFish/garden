/** Colour presets, all in OKLCH — the system's own colour space, no hex literals. */

export const BG_PRESETS = [
  { label: "Pure White", value: "oklch(1 0 0)" },
  { label: "Warm Paper", value: "oklch(0.9659 0.0079 73.7)" },
  { label: "Soft Cream", value: "oklch(0.955 0.018 85)" },
  { label: "Sage Mist", value: "oklch(0.95 0.016 150)" },
  { label: "Warm Charcoal", value: "oklch(0.2393 0.0108 60.9)" },
  { label: "Deep Slate", value: "oklch(0.19 0.015 255)" },
  { label: "Carbon", value: "oklch(0.1908 0.002 106.6)" },
];

export const FG_PRESETS = [
  { label: "Warm Ink", value: "oklch(0.2686 0 0)" },
  { label: "Espresso", value: "oklch(0.3444 0.0488 67.4)" },
  { label: "Forest Ink", value: "oklch(0.392 0.0488 67.4)" },
  { label: "Navy Ink", value: "oklch(0.28 0.045 255)" },
  { label: "Warm Parchment", value: "oklch(0.8663 0.0455 72.6)" },
  { label: "Soft Ivory", value: "oklch(0.88 0.018 85)" },
  { label: "Pure White", value: "oklch(1 0 0)" },
];

export const ACCENT_PRESETS = [
  { label: "Signal Red", value: "oklch(0.6 0.2 27)" },
  { label: "Amber", value: "oklch(0.5 0.12 55)" },
  { label: "Forest", value: "oklch(0.5 0.12 150)" },
  { label: "Teal", value: "oklch(0.6 0.1 195)" },
  { label: "Ocean", value: "oklch(0.55 0.15 245)" },
  { label: "Violet", value: "oklch(0.5 0.18 300)" },
  { label: "Candy Pink", value: "oklch(0.65 0.22 355)" },
];

export const PRESETS = { bg: BG_PRESETS, fg: FG_PRESETS, accent: ACCENT_PRESETS };
export const ROLE_LABEL = { bg: "Background", fg: "Foreground", accent: "Accent" };
