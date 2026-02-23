/**
 * Math Module — Standalone mathematical notation rendering.
 *
 * Scans the page for LaTeX-style markers ($$, $) and renders them via KaTeX.
 */

export default {
  id: "math",
  name: "Math (KaTeX)",
  description: "Mathematical notation rendering with KaTeX",

  styles: ["./styles.css"],
  client: ["./client.js"],

  metadata: {
    version: "1.0.0",
    tags: ["math", "katex", "latex"],
  },
};
