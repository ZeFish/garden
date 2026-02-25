/**
 * p5 Module — Client accessor
 *
 * The p5.js UMD build is preloaded in <head> by the module manifest's
 * scripts: field, so window.p5 is available by the time any Svelte island
 * mounts. No async fetch needed.
 *
 * @example
 * import { getP5 } from "@stnd/modules/p5/client.js";
 *
 * onMount(() => {
 *   const p5 = getP5();
 *   instance = new p5(sketch, container);
 * });
 */

/**
 * Return the p5 constructor from window.
 * Must be called inside onMount (browser only).
 * @returns {typeof p5}
 */
export function getP5() {
  if (!window.p5) throw new Error("[p5] window.p5 not found — is the p5 module loaded?");
  return window.p5;
}
