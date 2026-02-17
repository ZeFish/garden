/**
 * Visual Mermaid Module
 *
 * Purpose:
 * - Detect notes that define Mermaid diagrams.
 * - Inject Mermaid initializer via module `scripts` pipeline (no core changes).
 * - Leave rendering to client-side (initializer transforms code fences).
 *
 * Detection (for Press plugin matching):
 * - Frontmatter: type: diagram OR mermaid: true
 * - Code fences: ```mermaid or ```diagram
 * - Common keywords: graph TD/LR, sequenceDiagram, classDiagram, stateDiagram
 */

function containsMermaid(frontmatter = {}, content = "") {
  if (
    frontmatter.type === "diagram" ||
    frontmatter.mermaid === true ||
    frontmatter.mermaid === "true"
  ) {
    return true;
  }

  if (typeof content !== "string") return false;

  if (content.includes("```mermaid") || content.includes("```diagram")) {
    return true;
  }

  const keywords = [
    "graph TD",
    "graph LR",
    "sequenceDiagram",
    "classDiagram",
    "stateDiagram",
  ];

  return keywords.some((kw) => content.includes(kw));
}

export default {
  id: "press-mermaid",
  name: "Press Mermaid",
  description: "Diagram and flowchart rendering with Mermaid.js",

  // Self-contained client script that:
  // 1. Detects `pre code.language-mermaid` blocks on the page
  // 2. Dynamically imports Mermaid from CDN only when diagrams exist
  // 3. Renders diagrams and replaces code blocks with SVGs
  // 4. Re-runs on Astro view-transition page swaps
  scripts: ["./mermaid-init.js"],

  press: {
    match: ({ frontmatter, content }) => containsMermaid(frontmatter, content),
    render: (html) => html, // pass-through; mermaid-init handles client rendering
  },

  metadata: {
    version: "3.0.0",
    tags: ["diagram", "mermaid", "flowchart", "visualization"],
  },
};
