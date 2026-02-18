/**
 * Mermaid Module — Thin wrapper around @stnd/press/features/mermaid.
 *
 * Detection logic and feature descriptor live in Press.
 * This module manifest wires the client script into the StndInit pipeline.
 */

import mermaid from "@stnd/press/features/mermaid";

export default {
  id: "press-mermaid",
  name: "Press Mermaid",
  description: "Diagram and flowchart rendering with Mermaid.js",

  scripts: ["@stnd/press/features/mermaid/client"],

  press: mermaid.press,

  metadata: {
    version: "3.0.0",
    tags: ["diagram", "mermaid", "flowchart", "visualization"],
  },
};
