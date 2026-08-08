/**
 * Notes actions bundle for Launcher
 *
 * Thin command triggers — all real logic lives in
 * @modules/core/client/note-actions.ts so buttons, keyboard
 * shortcuts, and the command palette share the same code path.
 */

import { navigate } from "astro:transitions/client";

const noteActions = [
  {
    trigger: "::new",
    meta: {
      title: "New Note",
      desc: "Create a new note",
      icon: "ph:plus-circle",
      context: "garden",
    },
    action: () => navigate("/writer"),
  },
  {
    trigger: "::edit",
    meta: {
      title: "Edit Current Note",
      desc: "Edit note you're currently viewing",
      icon: "ph:pencil-simple",
      context: ["note", "owner", "garden"],
    },
    action: async () => {
      const { editCurrentNote } = await import("@modules/core/client/note-actions");
      editCurrentNote();
    },
  },
  {
    trigger: "::delete",
    meta: {
      title: "Delete Current Note",
      desc: "Permanently remove this note",
      icon: "ph:trash",
      context: ["note", "owner", "garden"],
    },
    action: async () => {
      const { deleteCurrentNote } = await import("@modules/core/client/note-actions");
      deleteCurrentNote();
    },
  },
  {
    trigger: "::copy",
    meta: {
      title: "Copy Short Link",
      desc: "Copy short link to clipboard",
      icon: "copy",
      context: "note",
    },
    action: async () => {
      const { copyNoteLink } = await import("@modules/core/client/note-actions");
      copyNoteLink();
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
      const { copyNoteContent } = await import("@modules/core/client/note-actions");
      copyNoteContent();
    },
  },
];

export default noteActions;
