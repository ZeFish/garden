/**
 * p5 Module — Client Loader
 *
 * Provides a lazy loader for p5.js from CDN.
 * Use `loadP5()` in Svelte `onMount` or any async context.
 *
 * @example
 * import { loadP5 } from "@stnd/modules/p5/client.js";
 *
 * onMount(async () => {
 *   const p5 = await loadP5();
 *   instance = new p5(sketch, container);
 * });
 */

const P5_CDN = "https://cdn.jsdelivr.net/npm/p5@1/lib/p5.min.js";

let loading = null;

/**
 * Load p5.js from CDN via script tag (UMD build, sets window.p5).
 * Cached after first call — safe to call multiple times.
 * @returns {Promise<typeof p5>}
 */
export function loadP5() {
  if (window.p5) return Promise.resolve(window.p5);
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = P5_CDN;
    script.onload = () => resolve(window.p5);
    script.onerror = () => reject(new Error("Failed to load p5.js from CDN"));
    document.head.appendChild(script);
  });

  return loading;
}
