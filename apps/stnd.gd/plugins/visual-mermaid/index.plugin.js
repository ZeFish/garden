/**
 * Visual Mermaid Spore
 *
 * Purpose:
 * - Detect notes that define Mermaid diagrams.
 * - Inject Mermaid library + local initializer via <head> (no core changes).
 * - Leave rendering to client-side (initializer transforms code fences).
 *
 * Detection:
 * - Frontmatter: type: diagram OR mermaid: true
 * - Code fences: ```mermaid or ```diagram
 * - Common keywords: graph TD/LR, sequenceDiagram, classDiagram, stateDiagram
 */

const MERMAID_VERSION = "10";

const headMarkup = `
<link rel="stylesheet" href="/plugins/mermaid.css">
<script defer src="https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js"></script>
<script defer src="/plugins/mermaid-init.js"></script>
`;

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
  id: "visual-mermaid",
  name: "Visual Mermaid",
  description: "Diagram and flowchart rendering with Mermaid.js",
  head: [{ inline: headMarkup }],
  press: {
    match: ({ frontmatter, content }) => containsMermaid(frontmatter, content),
    render: (html) => html, // pass-through; mermaid-init handles client rendering
  },
  metadata: {
    version: "2.0.0",
    tags: ["diagram", "mermaid", "flowchart", "visualization"],
  },
};
