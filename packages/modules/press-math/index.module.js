/**
 * Academic Math Module
 *
 * Purpose:
 * - Activate KaTeX for notes containing math.
 * - Inject KaTeX initializer via module `scripts` pipeline (no core changes).
 * - Leave rendering to client-side (initializer transforms math delimiters).
 *
 * Detection (for Press plugin matching):
 * - Frontmatter: type: math or math: true
 * - Content markers: $$block$$, $inline$, \frac, \sum, \int, \sqrt
 */

function containsMath(frontmatter = {}, content = "") {
  if (
    frontmatter.type === "math" ||
    frontmatter.math === true ||
    frontmatter.math === "true"
  ) {
    return true;
  }
  if (typeof content !== "string") return false;
  if (content.includes("$$")) return true;
  if (content.includes("$") && /\$[^$]+\$/m.test(content)) return true;
  const latexMarkers = [
    "\\frac",
    "\\sum",
    "\\int",
    "\\sqrt",
    "\\alpha",
    "\\beta",
    "\\gamma",
    "\\Delta",
  ];
  return latexMarkers.some((m) => content.includes(m));
}

export default {
  id: "press-math",
  name: "Press Math",
  description: "Mathematical notation rendering with KaTeX",

  // Self-contained client script that:
  // 1. Detects math delimiters on the page ($, $$, \[, \()
  // 2. Dynamically loads KaTeX CSS + JS from CDN only when math exists
  // 3. Renders math via auto-render and replaces delimiters with formatted output
  // 4. Re-runs on Astro view-transition page swaps
  scripts: ["./katex-init.js"],

  press: {
    match: ({ frontmatter, content }) => containsMath(frontmatter, content),
    render: (html) => html, // pass-through; rendering is handled client-side by KaTeX
  },

  metadata: {
    version: "3.0.0",
    tags: ["math", "katex", "latex", "academic"],
  },
};
