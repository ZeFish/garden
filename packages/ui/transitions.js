/**
 * Standard Garden Centralized Transitions
 * Combines standard Svelte transitions with custom UI transitions (blur, scale)
 * using unified default durations and easings.
 */

import { fade as svelteFade, slide as svelteSlide, fly as svelteFly } from "svelte/transition";
import { quintOut } from "svelte/easing";

// Standard default transition settings matching Standard UI tokens
const DEFAULT_DURATION = 250;
const DEFAULT_EASING = quintOut;

/**
 * Standard Fade
 */
export function fade(node, { duration = DEFAULT_DURATION, easing = DEFAULT_EASING, ...opts } = {}) {
  return svelteFade(node, { duration, easing, ...opts });
}

/**
 * Standard Slide
 */
export function slide(node, { duration = DEFAULT_DURATION, easing = DEFAULT_EASING, ...opts } = {}) {
  return svelteSlide(node, { duration, easing, ...opts });
}

/**
 * Standard Fly
 */
export function fly(node, { duration = DEFAULT_DURATION, easing = DEFAULT_EASING, ...opts } = {}) {
  return svelteFly(node, { duration, easing, ...opts });
}

/**
 * Fade + Blur transition
 * Animates opacity and backdrop-filter blur together, optionally with saturation (e.g. Focus backdrop)
 */
export function blurFade(
  node,
  { duration = DEFAULT_DURATION, maxBlur = 20, saturate = null, easing = DEFAULT_EASING } = {},
) {
  return {
    duration,
    easing,
    css: (t) => {
      const blurPart = maxBlur ? `blur(${t * maxBlur}px)` : "";
      const satPart = saturate !== null ? `saturate(${1 - (1 - saturate) * t})` : "";
      const filter = [blurPart, satPart].filter(Boolean).join(" ");
      return `
            opacity: ${t};
            ${filter ? `backdrop-filter: ${filter};` : ""}
            ${filter ? `-webkit-backdrop-filter: ${filter};` : ""}
        `;
    },
  };
}

/**
 * Scale + Blur + Fade transition
 * Combines scale, blur, and fade for modal-like elements
 */
export function scaleBlurFade(
  node,
  { duration = DEFAULT_DURATION, maxBlur = 20, start = 0.95, easing = DEFAULT_EASING } = {},
) {
  return {
    duration,
    easing,
    css: (t) => `
            opacity: ${t};
            transform: scale(${start + (1 - start) * t});
            backdrop-filter: blur(${t * maxBlur}px);
        `,
  };
}

/**
 * Blur transition (backdrop only, no fade)
 */
export function blur(node, { duration = DEFAULT_DURATION, maxBlur = 8, easing = DEFAULT_EASING } = {}) {
  return {
    duration,
    easing,
    css: (t) => `backdrop-filter: blur(${t * maxBlur}px);`,
  };
}
