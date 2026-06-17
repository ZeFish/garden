/**
 * CITE SPORE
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

  // RUNTIME: Launcher command. The engine reads hooks (→ virtual:stnd/components),
  // not a top-level `launcher:` key; the command lives in an action-file bundle.
  hooks: {
    "launcher:action": [
      { action: "./actions/cite.js", meta: { label: "Cite" } },
    ],
  },

  graft: {
    label: "Quote Selection",
    icon: "ph:quotes",
    filter: (selection) =>
      typeof selection === "string" && selection.trim().length > 0,
    action: async (selection) => {
      const { getCurrentSlug } = await import("@modules/core/client/urls");
      const slug = getCurrentSlug();
      if (!slug) {
        log.info("No note to cite - not viewing a note");
        window.toast("No note to cite", "error");
        return;
      }

      try {
        const { actions } = await import("astro:actions");
        const { navigate } = await import("astro:transitions/client");

        const result = await actions.getNote({ slug });
        const note = result.data;

        if (!note) {
          window.toast("Note not found or access denied", "error");
          return;
        }

        const citedTitle = note.title || "Untitled";
        let wikilink;
        if (note.username && note.slug) {
          wikilink = `[[@${note.username}/${note.slug}]]`;
        } else if (note.nano_id) {
          wikilink = `[[a/${note.nano_id}]]`;
        } else {
          wikilink = `[[${citedTitle}]]`;
        }

        const quoted = selection.trim().replace(/\n/g, "\n> ");
        const citationContent = `Citing: ${wikilink}\n\n---\n\n> ${quoted}\n\n`;

        window.toast("Creating citation note...", "info");

        const createResult = await actions.createNote({
          title: `Citation: ${citedTitle}`,
          content: citationContent,
          visibility: note.visibility || "public",
        });

        if (!createResult.data?.url) {
          window.toast("Failed to create citation note", "error");
          return;
        }

        const editorPath = `/writer${createResult.data.url}`;
        window.toast("Opening citation in editor...", "success");
        await navigate(editorPath);
      } catch (err) {
        log.error("Citation failed:", err);
        window.toast(
          "Failed to create citation: " + (err.message || "Unknown error"),
          "error",
        );
      }
    },
  },
};
