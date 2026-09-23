/**
 * Launcher action for graft-cite: ::cite → create a new note that wikilinks the
 * current note, then open it in the editor. Registered via the manifest's
 * hooks["launcher:action"]. (The selection-toolbar `graft:` action stays in the
 * manifest — separate surface.)
 */
const citeCurrentNote = async () => {
  const { getCurrentSlug } = await import("@modules/core/client/urls");
  const slug = getCurrentSlug();
  if (!slug) {
    window.toast("No note to cite", "error");
    return;
  }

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

  const citationContent = `Citing: ${wikilink}\n\n---\n\n`;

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

  window.toast("Opening citation in editor...", "success");
  await navigate(`/writer${createResult.data.url}`);
};

const citeCommands = [
  {
    trigger: "::cite",
    meta: {
      title: "Cite Current Note",
      desc: "New note that quotes/links this one",
      icon: "ph:quotes",
      context: ["note", "garden"],
    },
    action: async () => {
      try {
        await citeCurrentNote();
      } catch (err) {
        console.error("Citation failed:", err);
        window.toast(
          "Failed to create citation: " + (err?.message || "Unknown error"),
          "error",
        );
      }
    },
  },
];

export default citeCommands;
