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
  scripts: [{ src: "./client.js", init: "init", refresh: "refresh" }],

  metadata: {
    version: "1.0.0",
    tags: ["diagram", "mermaid", "flowchart"],
  },
};
