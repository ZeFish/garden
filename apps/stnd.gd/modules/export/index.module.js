/**
 * EXPORT SPORE (Unified)
 *
 * Capabilities:
 * - Download current note as .md/.txt via injected routes (/[...slug]/md, .md, .txt)
 * - Export current note with attachments (ZIP)
 * - Export entire garden (all notes + attachments) for signed-in user (ZIP)
 *
 * Commands:
 * - ::export          → export current note (markdown)
 * - ::export-with-attachments → export current note with attachments (zip)
 * - ::export-my-garden → export all notes for signed-in user (zip)
 */
// Removed top-level import to avoid load-time resolution issues in Node
// import { getCurrentSlug } from "@/client/urls";

export default {
  id: "export",
  name: "Exports",
  description: "Export notes as markdown or ZIP with attachments.",

  // ROUTES: markdown download endpoints (suffix + extensions)
  routes: [
    { path: "/[...slug]/md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].md", entrypoint: "./routes/md-endpoint.js" },
    { path: "/[...slug].txt", entrypoint: "./routes/md-endpoint.js" },
  ],

  // RUNTIME: Launcher command (single entry with prompt options)
  launcher: {
    label: "Export...",
    icon: "ph:download",
    trigger: (q) =>
      q === "::export" ||
      q === "::export-with-attachments" ||
      q === "::export-my-garden",
    action: async () => {
      const { actions } = await import("astro:actions");
      const { sanitizeFilename, makeUniqueFilename, downloadBlob } =
        await import("./utils.js");
      const { zipSync, strToU8 } = await import("fflate");
      const { getCurrentSlug } = await import("@modules/root/client/urls");

      const exportCurrentMarkdown = async () => {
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
        const slug = getCurrentSlug();
        if (!slug) {
          window.toast("No note to export", "error");
          return;
        }
        window.toast("Preparing export...", "info");
        const result = await actions.exportNoteWithAttachments({ slug });
        if (result?.error)
          throw new Error(result.error.message || "Export failed");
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
        const { visitorStore } = await import("@modules/root/models/Visitor");
        const currentUser = visitorStore.get();
        if (!currentUser) {
          window.toast("Please log in to export your garden", "error");
          return;
        }
        window.toast(
          "Preparing garden export... This may take a moment.",
          "info",
        );
        const result = await actions.exportGarden();
        if (result?.error)
          throw new Error(result.error.message || "Export failed");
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

      try {
        const choice = (
          window.prompt(
            "Export:\\n1) Current note (markdown)\\n2) Current note with attachments (zip)\\n3) My garden (zip)",
          ) || ""
        ).trim();
        if (choice === "1") return exportCurrentMarkdown();
        if (choice === "2") return exportCurrentWithAttachments();
        if (choice === "3") return exportGarden();
        window.toast("Export cancelled", "info");
      } catch (err) {
        console.error("Export failed:", err);
        window.toast(err?.message || "Failed to export", "error");
      }
    },
  },
};
