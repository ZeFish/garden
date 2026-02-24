/**
 * GSAP Module — Client Loader
 *
 * Provides lazy loaders for GSAP core and plugins from CDN.
 * Use `loadGsap()` in Svelte `onMount` or any async context.
 *
 * @example
 * import { loadGsap } from "@stnd/modules/gsap/client.js";
 *
 * onMount(async () => {
 *   const { gsap, ScrollTrigger } = await loadGsap();
 *   gsap.registerPlugin(ScrollTrigger);
 *   // ...
 * });
 */

const GSAP_VERSION = "3";
const GSAP_CDN = `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}`;

let loading = null;

/**
 * Load GSAP core + ScrollTrigger from CDN (ESM build).
 * Cached after first call — safe to call multiple times.
 * @returns {Promise<{ gsap: typeof gsap, ScrollTrigger: typeof ScrollTrigger }>}
 */
export function loadGsap() {
  if (loading) return loading;

  loading = Promise.all([
    import(/* @vite-ignore */ `${GSAP_CDN}/index.js`),
    import(/* @vite-ignore */ `${GSAP_CDN}/ScrollTrigger.js`),
  ]).then(([gsapMod, stMod]) => {
    const gsap = gsapMod.gsap ?? gsapMod.default;
    const ScrollTrigger = stMod.ScrollTrigger ?? stMod.default;
    gsap.registerPlugin(ScrollTrigger);
    return { gsap, ScrollTrigger };
  });

  return loading;
}
