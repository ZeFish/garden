/**
 * Launcher action for cite: ::cite → create a new note that wikilinks the
 * current note, then open it in the editor. Registered via the manifest's
 * hooks["launcher:action"].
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

  const safeTitle = `Citation: ${citedTitle}`.replace(/"/g, '\\"');
  const citationContent = `---\ntitle: "${safeTitle}"\nvisibility: ${note.visibility || "private"}\n---\n\nCiting: ${wikilink}\n\n---\n\n`;

  sessionStorage.setItem(
    "stnd:writer-draft",
    JSON.stringify({ content: citationContent }),
  );
  await navigate("/writer");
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
