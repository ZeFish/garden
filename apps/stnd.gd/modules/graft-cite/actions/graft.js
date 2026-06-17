/**
 * Graft action for graft-cite: Quote Selection.
 * Creates a new note quoting the selected text and citing the source note via a wikilink.
 */
import Log from "@stnd/log";

const log = Log({ scope: "cite-graft" });

export default {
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
        visibility: note.visibility || "private",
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
};
