/**
 * KaTeX Feature — Built-in Press feature for math rendering.
 *
 * Provides detection logic and feature descriptor.
 * Client-side rendering is handled by katex-init.js (loaded via module scripts pipeline).
 *
 * @module @stnd/press/features/katex
 */

/**
 * Detect whether content contains mathematical notation.
 *
 * Checks:
 * - Frontmatter: type: math OR math: true
 * - Content markers: $$block$$, $inline$
 * - LaTeX commands: \frac, \sum, \int, \sqrt, \alpha, \beta, \gamma, \Delta
 */
export function containsMath(frontmatter = {}, content = "") {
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
  id: "katex",
  name: "KaTeX Math",
  description: "Mathematical notation rendering with KaTeX",

  press: {
    match: ({ frontmatter, content }) => containsMath(frontmatter, content),
    render: (html) => html, // pass-through; katex-init handles client rendering
  },
};
