// @ts-nocheck
/**
 * STANDARD EDITOR - Unified & Robust
 */

import {
  EditorView,
  keymap,
  Decoration,
  ViewPlugin,
  WidgetType,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
} from "@codemirror/view";
import { EditorState, StateField, StateEffect } from "@codemirror/state";
import { history, historyKeymap, defaultKeymap } from "@codemirror/commands";
import {
  indentOnInput,
  syntaxTree,
  bracketMatching,
} from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  HighlightStyle,
  syntaxHighlighting,
  defaultHighlightStyle,
  indentUnit,
} from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

import { imageUploadExtension } from "./image-upload.js";
import { smartPasteExtension } from "./smart-paste.js";

/* ==========================================================================
   PART 1: THE THEME
   ========================================================================== */

export const standardTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontFamily: "var(--font-text)",
    background: "transparent !important",
    outline: "none !important",
    minHeight: "var(--space-10)",
    color: "var(--color-foreground)",
    fontSize: "var(--size-base)",
    lineHeight: "var(--line-height)",
  },

  "& *": {
    outline: "none !important",
  },

  ".cm-content": {
    caretColor: "var(--color-accent)",
    outline: "none !important",
    overflowWrap: "break-word !important",
    wordBreak: "break-word !important",
    textWrap: "pretty !important",
    whiteSpace: "pre-wrap !important",
    flexShrink: "1 !important",
    minWidth: "0 !important",
  },

  ".cm-line": {
    whiteSpace: "pre-wrap !important",
    wordBreak: "break-word !important",
    overflowWrap: "anywhere !important",
    minWidth: "0 !important",
    padding: "0",
  },

  ".cm-scroller": {
    fontFamily: "inherit !important",
    overflow: "hidden !important",
  },

  // Selection & Cursor
  ".cm-cursor, .cm-dropCursor": {
    borderBottomColor: "var(--color-accent)",
    borderBottomWidth: "var(--stroke-width-lg)",
  },
  ".cm-selectionBackground, .cm-focused .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--color-yellow) 25%, transparent)",
  },

  // Gutters (Hidden)
  ".cm-gutters": { display: "none !important" },

  // Frontmatter specifics (Extreme specificity to kill heading styles)
  ".cm-frontmatter-block, .cm-frontmatter-block *": {
    fontFamily: "var(--font-monospace) !important",
    fontSize: "var(--size-sm) !important",
    color: "var(--color-subtle) !important",
    backgroundColor: "transparent !important",
    textDecoration: "none !important",
    fontStyle: "normal !important",
    lineHeight: "1",
    letterSpacing: "normal !important",
    display: "inline-block !important",
    width: "100%",
  },
  ".cm-line:has(.cm-frontmatter-block)": {
    lineHeight: "1 !important",
  },
  ".cm-frontmatter-delimiter, .cm-frontmatter-delimiter *": {
    color: "var(--color-subtle) !important",
    opacity: "0.5 !important",
    fontFamily: "var(--font-monospace) !important",
    fontSize: "var(--size-sm) !important",
    fontWeight: "normal !important",
  },

  // Selection Bubble Styles (Integrated into theme)
  ".editor__selection-bubble": {
    display: "flex",
    gap: "var(--space-d3)",
    padding: "var(--space-d3)",
    border: "var(--border) !important",
    borderRadius: "var(--radius) !important",
    boxShadow: "var(--shadow) !important",
    background: "var(--color-background) !important",
  },
  ".editor__selection-bubble button": {
    background: "transparent",
    border: "none",
    color: "var(--color-foreground)",
    padding: "var(--space-d2)",
    cursor: "pointer",
    borderRadius: "var(--radius)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  ".editor__selection-bubble button:hover": {
    background: "var(--color-surface)",
    color: "var(--color-accent)",
  },
});

export const standardHighlightStyle = HighlightStyle.define([
  { tag: t.contentSeparator, color: "var(--color-subtle)", opacity: 0.5 },
  {
    tag: [t.heading, t.heading1],
    fontFamily: "var(--font-header) !important",
    fontSize: "var(--size-2xl)",
    fontWeight: "var(--font-weight-header)",
    color: "var(--color-header)",
  },
  {
    tag: t.heading2,
    fontFamily: "var(--font-header) !important",
    fontSize: "var(--size-xl)",
    fontWeight: "var(--font-weight-header)",
    color: "var(--color-header)",
  },
  {
    tag: t.heading3,
    fontFamily: "var(--font-header) !important",
    fontSize: "var(--size-lg)",
    fontWeight: "var(--font-weight-header)",
    color: "var(--color-header)",
  },
  {
    tag: [t.heading4, t.heading5, t.heading6],
    fontFamily: "var(--font-header) !important",
    fontWeight: "var(--font-weight-header)",
    color: "var(--color-header)",
  },
  { tag: t.strong, fontWeight: "var(--font-weight-bold)" },
  { tag: t.emphasis, fontStyle: "italic", color: "var(--color-italic)" },
  { tag: [t.link, t.url], color: "var(--color-link)", textDecoration: "none" },
  {
    tag: t.monospace,
    fontFamily: "var(--font-monospace)",
    backgroundColor: "var(--color-surface)",
    borderRadius: "var(--radius)",
  },
]);

/* ==========================================================================
   PART 2: FRONTMATTER DETECTION (Line-by-Line / Bulletproof)
   ========================================================================== */

const frontmatterStyling = ViewPlugin.fromClass(
  class {
    decorations;
    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }
    update(update) {
      if (update.docChanged || update.viewportChanged)
        this.decorations = this.buildDecorations(update.view);
    }

    buildDecorations(view) {
      const { state } = view;
      const decorations = [];
      let startLine = -1;
      let endLine = -1;

      // Scan first 50 lines for the fence
      const maxScan = Math.min(state.doc.lines, 50);
      for (let i = 1; i <= maxScan; i++) {
        const line = state.doc.line(i);
        const text = line.text.trim();
        if (text === "---" || text === "---") {
          if (startLine === -1) {
            startLine = i;
          } else {
            endLine = i;
            break;
          }
        }
      }

      if (startLine !== -1 && endLine !== -1) {
        for (let i = startLine; i <= endLine; i++) {
          const line = state.doc.line(i);
          const isDelimiter = line.text.trim().startsWith("-");
          decorations.push(
            Decoration.mark({
              class: isDelimiter
                ? "cm-frontmatter-delimiter"
                : "cm-frontmatter-block",
            }).range(line.from, line.to),
          );
        }
      }
      return Decoration.set(decorations, true);
    }
  },
  { decorations: (v) => v.decorations },
);

/* ==========================================================================
   PART 3: LIVE PREVIEW (Hide syntax)
   ========================================================================== */

const hideMarkdownSyntax = ViewPlugin.fromClass(
  class {
    decorations;
    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }
    update(update) {
      if (update.docChanged || update.selectionSet || update.viewportChanged)
        this.decorations = this.buildDecorations(update.view);
    }
    buildDecorations(view) {
      const widgets = [];
      const { state } = view;
      const cursorLine = state.doc.lineAt(state.selection.main.head).number;
      syntaxTree(state).iterate({
        enter: (node) => {
          const line = state.doc.lineAt(node.from).number;
          if (line === cursorLine) return;
          if (
            ["StrongEmphasis", "Emphasis", "InlineCode"].includes(node.name)
          ) {
            const markers = node.name === "StrongEmphasis" ? 2 : 1;
            widgets.push(
              Decoration.replace({
                widget: new (class extends WidgetType {
                  toDOM() {
                    let s = document.createElement("span");
                    s.style.display = "none";
                    return s;
                  }
                })(),
              }).range(node.from, node.from + markers),
            );
            widgets.push(
              Decoration.replace({
                widget: new (class extends WidgetType {
                  toDOM() {
                    let s = document.createElement("span");
                    s.style.display = "none";
                    return s;
                  }
                })(),
              }).range(node.to - markers, node.to),
            );
          }
        },
      });
      return Decoration.set(widgets, true);
    }
  },
  { decorations: (v) => v.decorations },
);

/* ==========================================================================
   PART 4: THE PRESET
   ========================================================================== */

export function editorPreset(options = {}) {
  return [
    highlightSpecialChars(),
    history(),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    bracketMatching(),
    rectangularSelection(),
    crosshairCursor(),
    indentUnit.of("  "),

    // Standard layers
    markdown({ base: markdownLanguage }),
    standardTheme,
    syntaxHighlighting(standardHighlightStyle),
    EditorView.lineWrapping,

    // Extensions
    options.frontmatterStyling !== false ? frontmatterStyling : [],
    options.livePreview !== false ? hideMarkdownSyntax : [],
    smartPasteExtension,
    imageUploadExtension,

    // Keymaps
    keymap.of([...defaultKeymap, ...historyKeymap]),
  ];
}
