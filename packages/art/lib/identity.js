/**
 * Standard Art — Identity Factory
 *
 * Creates a visual identity from a username.
 * Everything in the app derives from this — avatar, hero, inputs, buttons.
 * One string → entire visual universe.
 */

import { hashCode } from "./seed.js";
import { all as allStyles } from "./styles/index.js";

/**
 * @param {string} username
 */
export function createIdentity(username) {
  const hash = hashCode(username);
  const baseHue = hash % 360;

  // The user's "signature style" — deterministic
  const signatureStyle = allStyles[hash % allStyles.length].name;

  return {
    username,
    baseHue,
    signatureStyle,

    /** Generate a scoped seed for a specific context */
    seed: (context = "") => `${username}::${context}`,

    /** CSS custom properties for theming the whole UI */
    cssVars: {
      "--identity-hue": baseHue,
      "--identity-primary": `oklch(70% 0.15 ${baseHue})`,
      "--identity-soft": `oklch(95% 0.04 ${baseHue})`,
      "--identity-accent": `oklch(65% 0.20 ${(baseHue + 40) % 360})`,
      "--identity-glow": `oklch(70% 0.15 ${baseHue} / 0.3)`,
    },
  };
}
