/**
 * The colours the Workshop edits, as "roles": the three seeds every theme is built from
 * (background, foreground, accent) and the palette hues (red, blue…). Each role maps to one
 * token per colour scheme, e.g. `--color-light-red` / `--color-dark-red`.
 */
import { seedTokens } from "./tokens.js";

export const HUES = ["red", "orange", "yellow", "green", "cyan", "blue", "magenta", "purple", "pink", "brown"];
export const SEED_ROLES = ["bg", "fg", "accent"];

export const hueRole = (hue) => `hue:${hue}`;
export const isHueRole = (role) => role.startsWith("hue:");
export const hueOf = (role) => role.slice("hue:".length);

export const PALETTE_ROLES = HUES.map(hueRole);
export const ALL_ROLES = [...SEED_ROLES, ...PALETTE_ROLES];

/** The token a role is stored in for a scheme ("light" | "dark"). */
export function roleToken(role, scheme) {
  return isHueRole(role) ? `--color-${scheme === "dark" ? "dark" : "light"}-${hueOf(role)}` : seedTokens(scheme)[role];
}

/** The resolved (scheme-independent) token to read the colour from when the stored one is an expression. */
export function roleFallback(role) {
  if (isHueRole(role)) return `--color-${hueOf(role)}`;
  return { bg: "--color-background", fg: "--color-foreground", accent: "--color-accent" }[role];
}

const LABELS = { bg: "Background", fg: "Foreground", accent: "Accent" };

export function roleLabel(role) {
  if (isHueRole(role)) {
    const hue = hueOf(role);
    return hue[0].toUpperCase() + hue.slice(1);
  }
  return LABELS[role];
}
