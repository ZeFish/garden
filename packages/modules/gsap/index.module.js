/**
 * GSAP Module — Animation library loaded from CDN on demand.
 *
 * Provides a lazy loader for GSAP core and ScrollTrigger plugin.
 * No bundling — loaded at runtime from jsDelivr.
 *
 * Usage in components:
 *   import { loadGsap } from "@stnd/modules/gsap/client.js";
 */

export default {
  id: "gsap",
  name: "GSAP",
  description: "Animation library with ScrollTrigger — loaded from CDN on demand",

  metadata: {
    version: "1.0.0",
    tags: ["animation", "scroll", "gsap", "scroll-trigger"],
  },
};
