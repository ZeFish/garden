/**
 * Mermaid Feature — Built-in Press feature for diagram rendering.
 *
 * Provides detection logic and feature descriptor.
 * Client-side rendering is handled by mermaid-init.js (loaded via module scripts pipeline).
 *
 * @module @stnd/press/features/mermaid
 */

/**
 * Detect whether content contains Mermaid diagram definitions.
 *
 * Checks:
 * - Frontmatter: type: diagram OR mermaid: true
 * - Code fences: ```mermaid or ```diagram
 * - Common keywords: graph TD/LR, sequenceDiagram, classDiagram, stateDiagram
 */
export function containsMermaid(frontmatter = {}, content = "") {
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
  id: "mermaid",
  name: "Mermaid Diagrams",
  description: "Diagram and flowchart rendering with Mermaid.js",

  press: {
    match: ({ frontmatter, content }) => containsMermaid(frontmatter, content),
    render: (html) => html, // pass-through; mermaid-init handles client rendering
  },
};
