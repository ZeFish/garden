/**
 * Note page header actions.
 * Handles share/edit/delete interactions on elements with `data-note-action`.
 */

if (typeof document !== "undefined") {
  document.addEventListener("click", async (e: Event) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-note-action]");
    if (!target) return;

    e.preventDefault();
    const action = target.dataset.noteAction;
    const { editCurrentNote, deleteCurrentNote, copyNoteLink, reportCurrentNote } = await import(
      "@modules/core/client/note-actions"
    );

    if (action === "edit") editCurrentNote();
    else if (action === "delete") deleteCurrentNote();
    else if (action === "copy-link") copyNoteLink();
    else if (action === "report") reportCurrentNote(target.dataset.nanoId);
  });
}

export {};
