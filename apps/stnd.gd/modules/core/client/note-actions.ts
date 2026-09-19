// @ts-nocheck
/**
 * Note Actions — Client-side edit/delete/copy for stnd.gd
 *
 * These are the real domain operations. They work independently of
 * the Launcher — any UI surface (buttons, keyboard shortcuts, command
 * palette) can call them directly.
 */

import { navigate } from "astro:transitions/client";
import { userStore } from "@modules/core/models/User";
import {
  getCurrentSlug,
  getCurrentWriterPath,
  getCurrentShortUrl,
} from "./urls";
import { SHORT_DOMAIN } from "@modules/core/shortDomain";
import { copyToClipboard } from "@stnd/client/copy-to-clipboard";
import { confirm } from "@stnd/ui/dialog.js";
import Log from "@stnd/log";

const log = Log({ scope: "NoteActions" });

// =============================================================================
// EDIT
// =============================================================================

export async function editCurrentNote() {
  const currentUser = userStore.get();

  if (!currentUser) {
    window.toast?.("Please log in to edit notes", "error");
    return;
  }

  const writerPath = getCurrentWriterPath();
  const slug = getCurrentSlug();

  if (!writerPath || !slug) {
    window.toast?.("No editable note found for the current page", "error");
    return;
  }

  const { actions } = await import("astro:actions");
  try {
    const result = await actions.getNote({ slug });
    const note = result.data;

    if (!note) {
      window.toast?.("Note not found", "error", 5000);
      return;
    }

    if (!note.can_edit) {
      window.toast?.("Only the owner can edit this note.", "error", 5000);
      return;
    }

    try {
      await navigate(writerPath);
    } catch (navErr: any) {
      log.error("Navigation to editor failed:", navErr);
      window.toast?.(
        "Failed to open editor: " + (navErr?.message || "unknown error"),
        "error",
      );
    }
  } catch (err: any) {
    log.error("Failed to verify edit permissions:", err);
    window.toast?.(
      "Failed to open editor: " + (err.message || "unknown error"),
      "error",
    );
  }
}

// =============================================================================
// DELETE
// =============================================================================

export async function deleteCurrentNote() {
  const slug = getCurrentSlug();
  if (!slug) {
    log.info("No note to delete");
    return;
  }

  const confirmed = await confirm({
    title: "Delete Note?",
    description:
      "This action cannot be undone. The note will be permanently removed.",
    confirmLabel: "Delete",
    intent: "danger",
  });

  if (!confirmed) {
    return;
  }

  try {
    const { actions } = await import("astro:actions");
    await actions.deleteNote({ slug });
    window.toast?.("Note deleted successfully", "success");
    window.history.back();
  } catch (e: any) {
    log.error("Failed to delete note:", e);
    window.toast?.("Failed to delete note: " + e.message, "error");
  }
}

// =============================================================================
// COPY SHORT LINK
// =============================================================================

export async function copyNoteLink() {
  const slug = getCurrentSlug();
  if (!slug) {
    log.info("No note found to copy");
    return;
  }

  try {
    // Prefer nano_id from the Share button (server-rendered) for a reliable short URL.
    // getCurrentShortUrl() only works when the nano_id is in the URL path (anonymous notes).
    const nanoId = document.querySelector<HTMLElement>("[data-nano-id]")?.dataset.nanoId;
    const shortUrl = nanoId ? `https://${SHORT_DOMAIN}/${nanoId}` : getCurrentShortUrl();
    const success = await copyToClipboard(shortUrl);

    if (success) {
      window.toast?.("Short link copied!", "success");
    } else {
      throw new Error("Failed to copy");
    }
  } catch (err) {
    log.error("Failed to copy note link:", err);
    window.toast?.("Failed to copy link", "error");
  }
}

// =============================================================================
// COPY CONTENT
// =============================================================================

export async function copyNoteContent() {
  const slug = getCurrentSlug();
  if (!slug) {
    window.toast?.("No note to copy", "error");
    return;
  }

  try {
    const { actions } = await import("astro:actions");
    const result = await actions.getNote({ slug });
    const note = result.data;

    if (!note) {
      window.toast?.("Note not found or access denied", "error");
      return;
    }

    const content = note.content || "";
    const success = await copyToClipboard(content);

    if (success) {
      window.toast?.("Content copied to clipboard!", "success");
    } else {
      throw new Error("Failed to copy");
    }
  } catch (err) {
    log.error("Copy content failed:", err);
    window.toast?.("Failed to copy content", "error");
  }
}

// =============================================================================
// REPORT NOTE
// =============================================================================

export async function reportCurrentNote(targetNanoId?: string) {
  const nanoId =
    targetNanoId ||
    document.querySelector<HTMLElement>("[data-nano-id]")?.dataset.nanoId;

  if (!nanoId) {
    window.toast?.("Cannot identify note to report", "error");
    return;
  }

  const reason = window.prompt(
    "Reason for reporting this note (spam, harassment, illegal content, copyright):",
  );
  if (reason === null) {
    return; // Cancelled
  }

  try {
    const { actions } = await import("astro:actions");
    const result = await actions.reportNote({
      noteId: nanoId,
      reason: reason.trim() || undefined,
    });

    if (result.error) {
      window.toast?.(result.error.message || "Failed to submit report", "error");
    } else {
      window.toast?.(
        "Report submitted. Thank you for keeping the Garden safe.",
        "success",
      );
    }
  } catch (err: any) {
    log.error("Failed to report note:", err);
    window.toast?.(
      "Failed to submit report: " + (err?.message || "error"),
      "error",
    );
  }
}

