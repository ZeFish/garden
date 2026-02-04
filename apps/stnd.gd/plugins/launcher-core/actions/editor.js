/**
 * Editor actions bundle for Launcher
 * Provides markdown helpers for the Writer (editor context).
 */

import Log from "@stnd/log";

const log = Log({ scope: "LauncherEditor" });

/**
 * Insert markdown at the current cursor position in CodeMirror.
 * @param {string} text
 * @param {number} cursorOffset
 */
function insertMarkdown(text, cursorOffset = 0) {
  if (!window.location.pathname.startsWith("/writer")) {
    log.warn("Editor actions only work in writer context");
    return;
  }

  const cmView = window.editorView;
  if (!cmView) {
    log.warn("CodeMirror editor not found");
    return;
  }

  const { from, to } = cmView.state.selection.main;
  const finalPos = from + text.length + cursorOffset;

  cmView.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: finalPos },
  });

  cmView.focus();
}

const editorActions = [
  {
    trigger: "::heading",
    meta: {
      title: "Insert Heading",
      desc: "Insert markdown heading (# H1, ## H2, etc.)",
      icon: "ph:text-h",
      context: "editor",
    },
    action: () => insertMarkdown("## "),
  },
  {
    trigger: "::code",
    meta: {
      title: "Insert Code Block",
      desc: "Insert fenced code block",
      icon: "ph:code",
      context: "editor",
    },
    action: () => insertMarkdown("```\n\n```", -4),
  },
  {
    trigger: "::bold",
    meta: {
      title: "Insert Bold",
      desc: "Insert bold text (**text**)",
      icon: "ph:text-b",
      context: "editor",
    },
    action: () => insertMarkdown("****", -2),
  },
  {
    trigger: "::italic",
    meta: {
      title: "Insert Italic",
      desc: "Insert italic text (*text*)",
      icon: "ph:text-italic",
      context: "editor",
    },
    action: () => insertMarkdown("**", -1),
  },
  {
    trigger: "::link",
    meta: {
      title: "Insert Link",
      desc: "Insert markdown link [text](url)",
      icon: "ph:link",
      context: "editor",
    },
    action: () => insertMarkdown("[]()", -3),
  },
  {
    trigger: "::list",
    meta: {
      title: "Insert List",
      desc: "Insert bulleted list",
      icon: "ph:list-bullets",
      context: "editor",
    },
    action: () => insertMarkdown("- "),
  },
  {
    trigger: "::quote",
    meta: {
      title: "Insert Blockquote",
      desc: "Insert markdown blockquote",
      icon: "ph:quotes",
      context: "editor",
    },
    action: () => insertMarkdown("> "),
  },
  {
    trigger: "::hr",
    meta: {
      title: "Insert Divider",
      desc: "Insert horizontal rule (---)",
      icon: "ph:minus",
      context: "editor",
    },
    action: () => insertMarkdown("\n---\n\n"),
  },
  {
    trigger: "::view-raw",
    meta: {
      title: "Raw Mode",
      desc: "Switch to raw markdown view (Mechanic mode)",
      icon: "ph:code-bold",
      context: "editor",
    },
    action: () => {
      window.dispatchEvent(new CustomEvent("standard:toggle-view-mode"));
    },
  },
  {
    trigger: "::view-formatted",
    meta: {
      title: "Formatted Mode",
      desc: "Switch to formatted view (Weaver mode)",
      icon: "ph:text-aa",
      context: "editor",
    },
    action: () => {
      window.dispatchEvent(new CustomEvent("standard:toggle-view-mode"));
    },
  },
  {
    trigger: "::view",
    meta: {
      title: "Toggle View Mode",
      desc: "Switch between raw and formatted editor modes",
      icon: "ph:eye",
      context: "editor",
    },
    action: () => {
      window.dispatchEvent(new CustomEvent("standard:toggle-view-mode"));
    },
  },
];

export default editorActions;
