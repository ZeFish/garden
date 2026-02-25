/**
 * p5 Module — Creative coding with p5.js
 *
 * Provides a CDN-backed lazy loader for p5.js.
 * No bundling — p5 is loaded at runtime from jsDelivr.
 *
 * Usage in components:
 *   import { loadP5 } from "@stnd/modules/p5/client.js";
 */

export default {
  id: "p5",
  name: "p5",
  description: "Creative coding with p5.js — preloaded from CDN, available as window.p5",

  // UMD build: loads in <head> in parallel with the page, sets window.p5.
  // By the time a Svelte island mounts, window.p5 is already available.
  scripts: ["https://cdn.jsdelivr.net/npm/p5@1/lib/p5.min.js"],

  metadata: {
    version: "1.0.0",
    tags: ["canvas", "creative-coding", "p5", "generative-art"],
  },
};
