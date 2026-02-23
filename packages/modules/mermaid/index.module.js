/**
 * Mermaid Module — Standalone diagram and flowchart rendering.
 *
 * Scans the page for Mermaid syntax and renders it via Mermaid.js.
 */

export default {
  id: "mermaid",
  name: "Mermaid",
  description: "Diagram and flowchart rendering with Mermaid.js",

  styles: ["./styles.css"],
  client: ["./client.js"],

  metadata: {
    version: "1.0.0",
    tags: ["diagram", "mermaid", "flowchart"],
  },
};
