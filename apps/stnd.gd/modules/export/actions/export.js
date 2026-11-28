/**
 * Launcher actions for the Export module. Registered via the manifest's
 * hooks["launcher:action"] (the live API). One command per trigger — each does
 * its specific export directly (no prompt). Heavy deps are imported dynamically
 * inside each action (keeps this module light when bundled).
 *
 * ::export                    → current note as markdown
 * ::export-html               → current note as standalone offline HTML
 * ::export-with-attachments   → current note + attachments (zip)
 * ::export-my-garden          → all of the signed-in user's notes (zip)
 * ::export-garden-html        → entire garden as offline HTML website (zip)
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
  const { sanitizeFilename, downloadBlob } = await import("../utils.js");
  const { zipSync, strToU8 } = await import("fflate");
  const { getCurrentSlug } = await import("@modules/core/client/urls");

  const slug = getCurrentSlug();
  if (!slug) {
    window.toast("No note to export", "error");
    return;
  }
  window.toast("Preparing export...", "info");
  const result = await actions.getNote({ slug });
  const note = result?.data;
  if (!note) {
    window.toast("Note not found or access denied", "error");
    return;
  }
  const title = note.title || "untitled";
  const safeFilename = sanitizeFilename(title);

  const files = {};
  files[`${safeFilename}.md`] = strToU8(note.content || "");

  // Detect attachments referenced in note content
  const attachmentMatches = Array.from(
    (note.content || "").matchAll(/\/cdn\/(?:_s\/[^/]+\/)?([^\s"'<>?#)]+\/attachments\/([^\s"'<>?#)]+))/g),
  );

  if (attachmentMatches.length > 0) {
    window.toast(
      `Exporting note with ${attachmentMatches.length} attachment(s)...`,
      "info",
    );
    for (const match of attachmentMatches) {
      const src = match[0];
      const filename = match[2];
      try {
        const res = await fetch(src, { credentials: "omit" });
        if (res.ok) {
          const arrayBuffer = await res.arrayBuffer();
          files[`attachments/${filename}`] = new Uint8Array(arrayBuffer);
        }
      } catch (err) {
        console.warn("Failed to fetch attachment for export:", filename, err);
      }
    }
  }

  const zipped = zipSync(files, { level: 6 });
  const zipBlob = new Blob([zipped], { type: "application/zip" });
  downloadBlob(zipBlob, `${safeFilename}.zip`);
  window.toast(`Exported "${title}"`, "success");
};

const exportGarden = async () => {
  const { actions } = await import("astro:actions");
  const { sanitizeFilename, makeUniqueFilename, downloadBlob } = await import("../utils.js");
  const { zipSync, strToU8 } = await import("fflate");
  const { userStore } = await import("@modules/core/models/User");

  const currentUser = userStore.get();
  if (!currentUser) {
    window.toast("Please log in to export your garden", "error");
    return;
  }
  window.toast("Preparing garden export... This may take a moment.", "info");
  const result = await actions.listMyNotes({ limit: 100 });
  const notes = result?.data?.notes || [];

  if (!notes.length) {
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

    files[`${safeName}.md`] = strToU8(note.content || "");
  }

  const zipped = zipSync(files, { level: 6 });
  const zipBlob = new Blob([zipped], { type: "application/zip" });
  const localDate = new Date().toLocaleDateString("en-CA");
  const username = currentUser.username || "garden";
  const zipFilename = `${sanitizeFilename(username)}-export-${localDate}.zip`;
  downloadBlob(zipBlob, zipFilename);
  window.toast(`Exported ${notes.length} notes successfully!`, "success");
};

const filenameFromDisposition = (header, fallback) => {
  const match = header?.match(/filename="([^"]+)"/i);
  return match ? match[1] : fallback;
};

const exportCurrentHtml = async () => {
  const { sanitizeFilename, downloadBlob } = await import("../utils.js");
  const { getCurrentSlug } = await import("@modules/core/client/urls");

  const slug = getCurrentSlug();
  if (!slug) {
    window.toast("No note to export", "error");
    return;
  }
  window.toast("Building standalone HTML...", "info");
  const cleanSlug = slug.replace(/^\/+/, "");
  const res = await fetch(`/${cleanSlug}.html`);
  if (!res.ok) {
    window.toast("Failed to export HTML", "error");
    return;
  }
  const blob = await res.blob();
  const fallback = `${sanitizeFilename(cleanSlug.split("/").pop() || "note")}.html`;
  const filename = filenameFromDisposition(res.headers.get("Content-Disposition"), fallback);
  downloadBlob(blob, filename);
  window.toast(`Exported "${filename}"`, "success");
};

const exportGardenHtml = async () => {
  const { downloadBlob } = await import("../utils.js");
  const { userStore } = await import("@modules/core/models/User");

  const currentUser = userStore.get();
  if (!currentUser) {
    window.toast("Please log in to export your garden", "error");
    return;
  }
  window.toast("Building offline HTML garden...", "info");
  const res = await fetch("/api/export/garden-html");
  if (!res.ok) {
    const msg = res.status === 404 ? "No notes to export" : "Failed to export offline garden";
    window.toast(msg, "error");
    return;
  }
  const blob = await res.blob();
  const filename = filenameFromDisposition(
    res.headers.get("Content-Disposition"),
    "garden-html.zip",
  );
  downloadBlob(blob, filename);
  window.toast("Exported offline HTML garden", "success");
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
    trigger: "::export-html",
    meta: {
      title: "Export note (HTML)",
      desc: "Download the current note as a standalone offline .html file",
      icon: "ph:file-html",
      context: "note",
    },
    action: wrap(exportCurrentHtml),
  },
  {
    trigger: "::export-with-attachments",
    meta: {
      title: "Export note with attachments",
      desc: "Download current note and media as ZIP",
      icon: "ph:file-archive",
      context: "note",
    },
    action: wrap(exportCurrentWithAttachments),
  },
  {
    trigger: "::export-my-garden",
    meta: {
      title: "Export my garden",
      desc: "Download all notes in your garden as ZIP",
      icon: "ph:archive-box",
      context: "garden",
    },
    action: wrap(exportGarden),
  },
  {
    trigger: "::export-garden-html",
    meta: {
      title: "Export my garden (Offline HTML)",
      desc: "Download your entire garden as an offline HTML website (ZIP)",
      icon: "ph:globe-simple",
      context: "garden",
    },
    action: wrap(exportGardenHtml),
  },
];

export default exportCommands;
