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
  const path = window.location.pathname;
  if (path !== "/writer" && !path.startsWith("/writer/")) {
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
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("## "),
  },
  {
    trigger: "::code",
    meta: {
      title: "Insert Code Block",
      desc: "Insert fenced code block",
      icon: "ph:code",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("```\n\n```", -4),
  },
  {
    trigger: "::bold",
    meta: {
      title: "Insert Bold",
      desc: "Insert bold text (**text**)",
      icon: "ph:text-b",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("****", -2),
  },
  {
    trigger: "::italic",
    meta: {
      title: "Insert Italic",
      desc: "Insert italic text (*text*)",
      icon: "ph:text-italic",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("**", -1),
  },
  {
    trigger: "::link",
    meta: {
      title: "Insert Link",
      desc: "Insert markdown link [text](url)",
      icon: "ph:link",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("[]()", -3),
  },
  {
    trigger: "::list",
    meta: {
      title: "Insert List",
      desc: "Insert bulleted list",
      icon: "ph:list-bullets",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("- "),
  },
  {
    trigger: "::quote",
    meta: {
      title: "Insert Blockquote",
      desc: "Insert markdown blockquote",
      icon: "ph:quotes",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("> "),
  },
  {
    trigger: "::hr",
    meta: {
      title: "Insert Divider",
      desc: "Insert horizontal rule (---)",
      icon: "ph:minus",
      context: ["editor", "garden"],
    },
    action: () => insertMarkdown("\n---\n\n"),
  },

];

export default editorActions;
