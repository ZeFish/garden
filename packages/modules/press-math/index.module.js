/**
 * KaTeX Math Module — Thin wrapper around @stnd/press/features/katex.
 *
 * Detection logic and feature descriptor live in Press.
 * This module manifest wires the client script into the StndInit pipeline.
 */

import katex from "@stnd/press/features/katex";

export default {
  id: "press-math",
  name: "Press Math (KaTeX)",
  description: "Mathematical notation rendering with KaTeX",

  scripts: ["@stnd/press/features/katex/client"],

  press: katex.press,

  metadata: {
    version: "3.0.0",
    tags: ["math", "katex", "latex", "academic"],
  },
};
