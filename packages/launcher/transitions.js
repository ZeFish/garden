/**
 * Custom Svelte transitions
 * Combines fade + blur for smooth overlay animations
 */

/**
 * Fade + Blur transition
 * Animates opacity and backdrop-filter blur together
 * @param {HTMLElement} node - The DOM node to animate
 * @param {Object} options - Configuration options
 * @param {number} options.duration - Animation duration in ms (default: 300)
 * @param {number} options.maxBlur - Maximum blur amount in px (default: 8)
 * @returns {Object} Svelte transition object
 */
export function blurFade(node, { duration = 500, maxBlur = 20, easing } = {}) {
  return {
    duration,
    easing,
    css: (t) => `
            opacity: ${t};
            backdrop-filter: blur(${t * maxBlur}px);
        `,
  };
}

/**
 * Scale + Blur + Fade transition
 * Combines scale, blur, and fade for modal-like elements
 * @param {HTMLElement} node - The DOM node to animate
 * @param {Object} options - Configuration options
 * @param {number} options.duration - Animation duration in ms (default: 300)
 * @param {number} options.maxBlur - Maximum blur amount in px (default: 8)
 * @param {number} options.start - Starting scale (default: 0.95)
 * @returns {Object} Svelte transition object
 */
export function scaleBlurFade(
  node,
  { duration = 500, maxBlur = 20, start = 0.9, easing } = {},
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
 * @param {HTMLElement} node - The DOM node to animate
 * @param {Object} options - Configuration options
 * @param {number} options.duration - Animation duration in ms (default: 300)
 * @param {number} options.maxBlur - Maximum blur amount in px (default: 8)
 * @returns {Object} Svelte transition object
 */
export function blur(node, { duration = 500, maxBlur = 8, easing } = {}) {
  return {
    duration,
    easing,
    css: (t) => `backdrop-filter: blur(${t * maxBlur}px);`,
  };
}
