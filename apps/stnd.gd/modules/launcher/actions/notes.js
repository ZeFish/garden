/**
 * Notes actions bundle for Launcher
 * Provides note management commands as spore-owned actions.
 */

import { navigate } from "astro:transitions/client";
import { visitorStore } from "@modules/core/models/Visitor";
import {
  getCurrentSlug,
  getCurrentWriterPath,
  getCurrentShortUrl,
} from "@modules/core/client/urls";
import { Note } from "@modules/core/models/Note";
import { copyToClipboard } from "@stnd/client/copy-to-clipboard";
import Log from "@stnd/log";

const log = Log({ scope: "LauncherNotes" });

/**
 * Get the full writer path for current page.
 * Examples:
 *  - /@username/slug -> /writer/@username/slug
 *  - /a/nano_id or /nano_id -> /writer/a/nano_id
 *  - /slug -> /writer/slug
 *
 * Returns null if no usable note path is present (e.g. profile page /@username).
 */

/**
 * Get the current note slug/identifier from the URL.
 */

const noteActions = [
  {
    trigger: "::new",
    meta: {
      title: "New Note",
      desc: "Create a new note",
      icon: "ph:plus-circle",
    },
    action: () => navigate("/writer"),
  },
  {
    trigger: "::edit",
    meta: {
      title: "Edit Current Note",
      desc: "Edit note you're currently viewing",
      icon: "ph:pencil-simple",
      context: ["note", "owner"],
    },
    action: async () => {
      const currentUser = visitorStore.get();

      if (import.meta.env.DEV) {
        log.debug(
          "🔍 [::edit] Current user:",
          currentUser ? { email: currentUser.email, id: currentUser.id } : null,
        );
        log.debug(
          "🔍 [::edit] Server session exists:",
          !!window.__INITIAL_VISITOR__,
        );
      }

      if (!currentUser) {
        window.toast("Please log in to edit notes", "error");
        return;
      }

      const writerPath = getCurrentWriterPath();
      const slug = getCurrentSlug();

      if (!writerPath || !slug) {
        window.toast("No editable note found for the current page", "error");
        return;
      }

      const { actions } = await import("astro:actions");
      try {
        const result = await actions.getNote({ slug });
        const note = result.data;

        if (!note) {
          window.toast("Note not found", "error", 5000);
          return;
        }

        if (import.meta.env.DEV) {
          log.debug("[Gate::edit] note object:", note);
          log.debug("[Gate::edit] note ownership:", {
            owner_id: note.owner_id,
            username: note.username,
          });
        }

        if (!note.can_edit) {
          if (import.meta.env.DEV && currentUser) {
            try {
              window.toast(
                `DEV: owner=${note.owner_id} username=${note.username} current=${currentUser.id}(${typeof currentUser.id}) currentUser=${currentUser.username} - cannot edit`,
                "info",
                8000,
              );
            } catch (e) {
              log.warn(
                "Failed to show DEV window.toast for ownership mismatch",
                e,
              );
            }
          }

          window.toast("Only the owner can edit this note.", "error", 5000);
          return;
        }

        window.toast("Opening editor...", "info", 1500);

        if (import.meta.env.DEV) {
          log.debug("[Gate::edit] Permission verified, navigating to editor", {
            writerPath,
            slug,
          });
        }

        try {
          await navigate(writerPath);
        } catch (navErr) {
          log.error("Navigation to editor failed:", navErr);
          window.toast(
            "Failed to open editor: " + (navErr?.message || "unknown error"),
            "error",
          );
        }
      } catch (err) {
        log.error("Failed to verify edit permissions:", err);
        window.toast(
          "Failed to open editor: " + (err.message || "unknown error"),
          "error",
        );
      }
    },
  },
  {
    trigger: "::delete",
    meta: {
      title: "Delete Current Note",
      desc: "Permanently remove this note",
      icon: "ph:trash",
      context: ["note", "owner"],
    },
    action: async () => {
      const slug = getCurrentSlug();
      if (!slug) {
        log.info("No note to delete");
        return;
      }

      if (
        confirm(
          "Are you sure you want to delete this note? This action cannot be undone.",
        )
      ) {
        try {
          const { actions } = await import("astro:actions");
          await actions.deleteNote({ slug });
          window.toast("Note deleted successfully", "success");
          window.history.back();
        } catch (e) {
          log.error("Failed to delete note:", e);
          window.toast("Failed to delete note: " + e.message, "error");
        }
      }
    },
  },
  {
    trigger: "::copy",
    meta: {
      title: "Copy Short Link",
      desc: "Copy short link (stdn.gd) to clipboard",
      icon: "copy",
      context: "note",
    },
    action: async () => {
      const slug = getCurrentSlug();
      if (!slug) {
        log.info("No note found to copy");
        return;
      }

      try {
        const shortUrl = getCurrentShortUrl();
        const success = await copyToClipboard(shortUrl);

        if (success) {
          window.toast("Short link copied!", "success");
          log.info("Short link copied:", shortUrl);
        } else {
          throw new Error("Failed to copy");
        }
      } catch (err) {
        log.error("Failed to copy note link:", err);
        window.toast("Failed to copy link", "error");
      }
    },
  },
  {
    trigger: "::copy-content",
    meta: {
      title: "Copy Content",
      desc: "Copy raw markdown content to clipboard",
      icon: "ph:clipboard-text",
      context: "note",
    },
    action: async () => {
      const slug = getCurrentSlug();
      if (!slug) {
        log.info("No note to copy");
        window.toast("No note to copy", "error");
        return;
      }

      try {
        const { actions } = await import("astro:actions");

        const result = await actions.getNote({ slug });
        const note = result.data;

        if (!note) {
          window.toast("Note not found or access denied", "error");
          return;
        }

        const content = note.content || "";
        const success = await copyToClipboard(content);

        if (success) {
          window.toast("Content copied to clipboard!", "success");
        } else {
          throw new Error("Failed to copy");
        }
      } catch (err) {
        log.error("Copy content failed:", err);
        window.toast("Failed to copy content", "error");
      }
    },
  },
];

export default noteActions;
