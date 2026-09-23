/**
 * CITE MODULE
 *
 * Creates a new note with a wikilink citation to the current note.
 * This enables quick annotation and response workflows in the garden.
 *
 * Philosophy: Ideas spawn ideas. Make it effortless to connect thoughts.
 * One command creates a new note that already references the source.
 *
 * Command: ::cite
 *
 * Flow:
 * 1. User is viewing a note (e.g., /@username/original-note)
 * 2. User triggers ::cite command
 * 3. System creates a new note with wikilink to the original note
 * 4. User is taken to the editor with the citation already in place
 *
 * Example citation format:
 * ```
 * Citing: [[Original Note Title]]
 *
 * ---
 *
 * [Your thoughts here]
 * ```
 */

import Log from "@stnd/log";

const log = Log({ scope: "cite" });

export default {
  id: "graft-cite",
  name: "Graft Cite",
  description:
    "Create a new note with a wikilink citation to the current note.",

  // RUNTIME: Launcher command and Graft selection command. The engine reads hooks
  // (→ virtual:stnd/components), not top-level keys.
  hooks: {
    "launcher:action": [
      { action: "./actions/cite.js", meta: { label: "Cite" } },
    ],
    "graft:action": [
      {
        action: "./actions/graft.js",
        meta: { label: "Quote Selection", icon: "ph:quotes" },
      },
    ],
  },
};
