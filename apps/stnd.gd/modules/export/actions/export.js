/**
 * Launcher actions for the Export module. Registered via the manifest's
 * hooks["launcher:action"] (the live API). One command per trigger — each does
 * its specific export directly (no prompt). Heavy deps are imported dynamically
 * inside each action (keeps this module light when bundled).
 *
 * ::export                    → current note as markdown
 * ::export-with-attachments   → current note + attachments (zip)
 * ::export-my-garden          → all of the signed-in user's notes (zip)
 */

const exportCurrentMarkdown = async () => {
  const { actions } = await import("astro:actions");
  const { sanitizeFilename, downloadBlob } = await import("../utils.js");
  const { getCurrentSlug } = await import("@modules/core/client/urls");

  const slug = getCurrentSlug();
  if (!slug) {
    window.toast("No note to export", "error");
    return;
  }
  const result = await actions.getNote({ slug });
  const note = result?.data;
  if (!note) {
    window.toast("Note not found or access denied", "error");
    return;
  }
  const content = note.content || "";
  const title = note.title || "untitled";
  const filename = `${sanitizeFilename(title)}.md`;
  const blob = new Blob([content], { type: "text/markdown" });
  downloadBlob(blob, filename);
  window.toast(`Exported "${title}"`, "success");
};

const exportCurrentWithAttachments = async () => {
  const { actions } = await import("astro:actions");
  const { sanitizeFilename } = await import("../utils.js");
  const { zipSync, strToU8 } = await import("fflate");
  const { getCurrentSlug } = await import("@modules/core/client/urls");

  const slug = getCurrentSlug();
  if (!slug) {
    window.toast("No note to export", "error");
    return;
  }
  window.toast("Preparing export...", "info");
  const result = await actions.exportNoteWithAttachments({ slug });
  if (result?.error) throw new Error(result.error.message || "Export failed");
  const { note, attachments } = result.data;
  const title = note.title || "untitled";
  const safeFilename = sanitizeFilename(title);

  const files = {};
  files[`${safeFilename}.md`] = strToU8(note.content || "");

  if (attachments?.length) {
    for (const attachment of attachments) {
      const bytes = new Uint8Array(attachment.data);
      files[`attachments/${attachment.filename}`] = bytes;
    }
    window.toast(
      `Exporting note with ${attachments.length} attachment${attachments.length > 1 ? "s" : ""}...`,
      "info",
    );
  }

  const zipped = zipSync(files, { level: 6 });
  const zipBlob = new Blob([zipped], { type: "application/zip" });
  downloadBlob(zipBlob, `${safeFilename}.zip`);
  window.toast(`Exported "${title}"`, "success");
};

const exportGarden = async () => {
  const { actions } = await import("astro:actions");
  const { sanitizeFilename, makeUniqueFilename } = await import("../utils.js");
  const { zipSync, strToU8 } = await import("fflate");
  const { userStore } = await import("@modules/core/models/User");

  const currentUser = userStore.get();
  if (!currentUser) {
    window.toast("Please log in to export your garden", "error");
    return;
  }
  window.toast("Preparing garden export... This may take a moment.", "info");
  const result = await actions.exportGarden();
  if (result?.error) throw new Error(result.error.message || "Export failed");
  const { notes, username } = result.data;
  if (!notes?.length) {
    window.toast("No notes to export", "error");
    return;
  }
  window.toast(`Exporting ${notes.length} notes...`, "info");

  const files = {};
  const used = new Set();

  for (const note of notes) {
    const title = note.title || note.slug || note.nano_id;
    const baseName = sanitizeFilename(title, note.nano_id);
    const safeName = makeUniqueFilename(baseName, used);
    used.add(safeName);

    if (note.attachments?.length) {
      files[`${safeName}/${safeName}.md`] = strToU8(note.content || "");
      for (const attachment of note.attachments) {
        const bytes = new Uint8Array(attachment.data);
        files[`${safeName}/attachments/${attachment.filename}`] = bytes;
      }
    } else {
      files[`${safeName}.md`] = strToU8(note.content || "");
    }
  }

  const zipped = zipSync(files, { level: 6 });
  const zipBlob = new Blob([zipped], { type: "application/zip" });
  const localDate = new Date().toLocaleDateString("en-CA");
  const zipFilename = `${sanitizeFilename(username || "garden")}-export-${localDate}.zip`;
  downloadBlob(zipBlob, zipFilename);
  window.toast(`Exported ${notes.length} notes successfully!`, "success");
};

const wrap = (fn) => async () => {
  try {
    await fn();
  } catch (err) {
    console.error("Export failed:", err);
    window.toast(err?.message || "Failed to export", "error");
  }
};

const exportCommands = [
  {
    trigger: "::export",
    meta: {
      title: "Export note (Markdown)",
      desc: "Download the current note as .md",
      icon: "ph:download",
      context: "note",
    },
    action: wrap(exportCurrentMarkdown),
  },
  {
    trigger: "::export-with-attachments",
    meta: {
      title: "Export note + attachments (ZIP)",
      desc: "Download the current note and its images as a zip",
      icon: "ph:download",
      context: "note",
    },
    action: wrap(exportCurrentWithAttachments),
  },
  {
    trigger: "::export-my-garden",
    meta: {
      title: "Export my garden (ZIP)",
      desc: "Download all your notes and attachments as a zip",
      icon: "ph:download",
      // Account-wide, unlike ::export/::export-with-attachments which act on
      // the current note and stay reader-visible everywhere.
      context: "garden",
      requireAuth: true,
    },
    action: wrap(exportGarden),
  },
];

export default exportCommands;
