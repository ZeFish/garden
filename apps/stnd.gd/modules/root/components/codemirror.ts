// @ts-nocheck
/**
 * STANDARD EDITOR - The Bridge Between Mechanic and Weaver
 *
 * A CodeMirror 6 configuration system that creates two distinct writing experiences:
 * 1. Standard.mechanic() - Raw, visible syntax, monospace, line numbers
 * 2. Standard.weaver() - Hidden syntax, variable fonts, beautiful typography
 *
 * This module provides extensions and themes that make CodeMirror feel like
 * a "Typewriter on fine paper" while maintaining file protocol honesty.
 */

import {
  EditorView,
  keymap,
  Decoration,
  ViewPlugin,
  WidgetType,
} from "@codemirror/view";
import { EditorState, StateField, StateEffect } from "@codemirror/state";
import { isModuleAllowed } from "@modules/root/models/plugin-utils";

import { navigate } from "astro:transitions/client";

import { imageUploadExtension } from "@modules/root/components/image-upload.js";
import { syntaxTree } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yaml } from "@codemirror/lang-yaml";
import { smartPasteExtension } from "@modules/root/components/smart-paste.js";

/* ==========================================================================
   PART 1: THE CHAMELEON THEME
   Uses CSS variables from standard-garden.css to adapt to any theme
   ========================================================================== */

/**
 * Creates a base theme that respects the Standard Garden CSS variables
 */
export const standardTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontFamily: "var(--font-text)",
    background: "transparent !important", // Match Writer.astro
    outline: "none !important",
    minHeight: "var(--space-10)",
    paddingBottom: "var(--space)",
    color: "var(--color-foreground)",
    fontSize: "var(--size-base)",
    lineHeight: "var(--line-height)",
  },

  "& *": {
    outline: "none !important",
  },

  "&.cm-focused": {
    outline: "none !important",
  },

  ".cm-content": {
    caretColor: "var(--color-accent)",
    outline: "none !important",
  },

  ".cm-cursor, .cm-dropCursor": {
    borderBottomColor: "var(--color-accent)",
    borderBottomWidth: "var(--stroke-width-lg)", // Thick, visible caret
  },

  ".cm-selectionBackground, .cm-focused .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--color-yellow) 25%, transparent)",
  },

  ".cm-activeLine": {
    backgroundColor: "transparent", // Fixed from 'red'
  },

  ".cm-line": {
    padding: "var(--trim) 0",
    lineHeight: "inherit",
  },

  ".cm-scroller": {
    overflow: "visible !important", // CRITICAL FOR BUBBLE
    fontFamily: "var(--font-text) !important",
    lineHeight: "inherit",
  },

  ".cm-placeholder, .cm-widgetBuffer": {
    verticalAlign: "baseline !important",
    color: "var(--color-subtle) !important",
  },

  ".cm-widgetBuffer": {
    display: "none !important",
  },

  ".cm-tooltip": {
    zIndex: "10000",
  },

  // Selection Bubble Styles (moved from Writer.astro)
  ".editor__selection-bubble": {
    display: "flex",
    position: "relative",
    top: "0",
    gap: "var(--trim)",
    padding: "var(--trim)",
    border: "var(--border) !important",
    borderRadius: "var(--radius) !important",
    boxShadow: "var(--shadow) !important",
    background: "var(--color-background) !important",
  },

  ".editor__selection-bubble button": {
    background: "transparent",
    border: "var(--stroke-width) solid transparent",
    color: "var(--color-foreground)",
    padding: "var(--leading)",
    cursor: "pointer",
    borderRadius: "var(--radius)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0",
    width: "var(--space)",
    height: "var(--space)",
  },

  ".editor__selection-bubble button svg": {
    width: "var(--space)",
    height: "var(--space)",
    display: "block",
  },

  ".editor__selection-bubble button:hover": {
    background: "var(--color-surface)",
    border: "var(--border)",
    boxShadow: "var(--shadow)",
    color: "var(--color-accent)",
  },

  // Gutters (line numbers) - hidden by default for Weaver
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: "var(--color-muted)",
    fontFamily: "var(--font-monospace)",
    fontSize: "var(--size-sm)",
  },

  // YAML Frontmatter styling - Applied to entire frontmatter block
  // YAML Frontmatter styling - Applied to entire frontmatter block
  ".cm-frontmatter-block": {
    fontFamily: "var(--font-monospace) !important",
    fontSize: "var(--size-sm)",
    fontWeight: "normal",
    color: "var(--color-subtle)",
    backgroundColor: "transparent",
    padding: "var(--trim) var(--leading)",
    textDecoration: "none",
  },
  ".cm-frontmatter-block *": {
    fontFamily: "inherit !important",
    fontSize: "inherit !important",
  },

  // Frontmatter delimiter styling (--- markers)
  ".cm-frontmatter-delimiter": {
    fontFamily: "var(--font-monospace)",
    fontSize: "var(--size-sm)",
    color: "var(--color-subtle)",
    opacity: "1",
    fontWeight: "normal",
  },
  ".cm-frontmatter-delimiter span": {
    color: "inherit !important",
    fontFamily: "inherit !important",
    fontWeight: "inherit !important",
  },

  // Markdown Headers - Use heading font
  ".cm-header-1": {
    fontFamily: "var(--font-header)",
    fontSize: "var(--size-2xl)",
    fontWeight: "var(--font-header-weight)",
    letterSpacing: "var(--font-header-letter-spacing)",
    color: "var(--color-header)",
    lineHeight: "1.2",
  },

  ".cm-header-2": {
    fontFamily: "var(--font-header)",
    fontSize: "var(--size-xl)",
    fontWeight: "var(--font-header-weight, 700)",
    letterSpacing: "var(--font-header-letter-spacing, -0.01em)",
    color: "var(--color-header)",
    lineHeight: "1.3",
  },

  ".cm-header-3": {
    fontFamily: "var(--font-header)",
    fontSize: "var(--size-lg)",
    fontWeight: "var(--font-header-weight)",
    color: "var(--color-header)",
    lineHeight: "1.4",
  },

  // Code blocks and inline code
  ".cm-monospace, .cm-code": {
    fontFamily: "var(--font-monospace)",
    fontSize: "var(--size-base)",
    backgroundColor: "var(--color-secondary)",
    borderRadius: "var(--radius)",
  },

  // Links
  ".cm-link": {
    color: "var(--color-link, var(--color-accent))",
    textDecoration: "none",
  },

  // Emphasis (bold, italic)
  ".cm-em": {
    fontStyle: "italic",
  },

  ".cm-strong": {
    fontWeight: "var(--font-weight-bold)",
  },

  // Lists
  ".cm-list": {
    color: "var(--color-muted)",
  },
});

/* ==========================================================================
   PART 2: LIVE PREVIEW DECORATIONS
   Hide markdown syntax when cursor is away, reveal when editing
   ========================================================================== */

/**
 * Creates decorations that hide markdown syntax markers
 * when the cursor is not on that line
 */
const hideMarkdownSyntax = ViewPlugin.fromClass(
  class {
    decorations;

    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }

    update(update) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = this.buildDecorations(update.view);
      }
    }

    buildDecorations(view) {
      const widgets = [];
      const { state } = view;
      const cursorLine = state.doc.lineAt(state.selection.main.head).number;

      for (const { from, to } of view.visibleRanges) {
        syntaxTree(state).iterate({
          from,
          to,
          enter: (node) => {
            const line = state.doc.lineAt(node.from).number;

            // Don't hide syntax on the line where cursor is
            if (line === cursorLine) return;

            const text = state.doc.sliceString(node.from, node.to);

            // Hide emphasis markers (**bold**, *italic*)
            if (node.name === "StrongEmphasis") {
              // Hide opening **
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.from, node.from + 2),
              );
              // Hide closing **
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.to - 2, node.to),
              );
            }

            if (node.name === "Emphasis") {
              // Hide opening *
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.from, node.from + 1),
              );
              // Hide closing *
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.to - 1, node.to),
              );
            }

            // Hide inline code backticks
            if (node.name === "InlineCode") {
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.from, node.from + 1),
              );
              widgets.push(
                Decoration.replace({
                  widget: new InvisibleWidget(),
                }).range(node.to - 1, node.to),
              );
            }

            // Hide link syntax
            if (node.name === "Link") {
              const linkText = text.match(/\[([^\]]+)\]\(([^)]+)\)/);
              if (linkText) {
                const openBracket = node.from;
                const closeBracket = node.from + linkText[1].length + 1;
                const openParen = closeBracket + 1;
                const closeParen = node.to - 1;

                // Hide brackets and parentheses
                widgets.push(
                  Decoration.replace({ widget: new InvisibleWidget() }).range(
                    openBracket,
                    openBracket + 1,
                  ),
                );
                widgets.push(
                  Decoration.replace({ widget: new InvisibleWidget() }).range(
                    closeBracket,
                    openParen + 1,
                  ),
                );
                widgets.push(
                  Decoration.replace({ widget: new InvisibleWidget() }).range(
                    closeParen,
                    closeParen + 1,
                  ),
                );
              }
            }
          },
        });
      }

      return Decoration.set(widgets, true);
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

/**
 * A widget that renders nothing (0px width, invisible)
 */
class InvisibleWidget extends WidgetType {
  toDOM() {
    const span = document.createElement("span");
    span.style.display = "none";
    return span;
  }

  ignoreEvent() {
    return false;
  }
}

/* ==========================================================================
   PART 4: TYPEWRITER SCROLLING
   Keeps the active line vertically centered
   ========================================================================== */

const typewriterScrolling = EditorView.domEventHandlers({
  keydown(event, view) {
    // After a short delay, center the cursor
    setTimeout(() => {
      // Defensive guards: view may be in unexpected state during early init
      if (!view || !view.state) return;
      const sel = view.state.selection.main;
      if (!sel) return;
      const cursorCoords = view.coordsAtPos(sel.head);
      if (cursorCoords) {
        const editorRect = view.dom.getBoundingClientRect();
        const targetScroll = cursorCoords.top - editorRect.height / 2;
        // guard scrollDOM presence
        if (view.scrollDOM && typeof view.scrollDOM.scrollTo === "function") {
          view.scrollDOM.scrollTo({
            top: view.scrollDOM.scrollTop + targetScroll - editorRect.top,
            behavior: "smooth",
          });
        }
      }
    }, 10);
  },
});

/* ==========================================================================
   PART 5: ZEN FOCUS MODE
   Fades out all paragraphs except the active one
   ========================================================================== */

const zenFocusMode = ViewPlugin.fromClass(
  class {
    decorations;

    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }

    update(update) {
      if (update.docChanged || update.selectionSet || update.viewportChanged) {
        this.decorations = this.buildDecorations(update.view);
      }
    }

    buildDecorations(view) {
      const { state } = view;
      const widgets = [];
      const cursorLine = state.doc.lineAt(state.selection.main.head).number;

      // Find the current paragraph (consecutive non-empty lines)
      let paraStart = cursorLine;
      let paraEnd = cursorLine;

      // Scan backwards to find paragraph start
      for (let i = cursorLine - 1; i >= 1; i--) {
        const line = state.doc.line(i);
        if (line.text.trim() === "") break;
        paraStart = i;
      }

      // Scan forwards to find paragraph end
      for (let i = cursorLine + 1; i <= state.doc.lines; i++) {
        const line = state.doc.line(i);
        if (line.text.trim() === "") break;
        paraEnd = i;
      }

      // Fade all lines outside current paragraph
      for (let i = 1; i <= state.doc.lines; i++) {
        if (i < paraStart || i > paraEnd) {
          const line = state.doc.line(i);
          widgets.push(
            Decoration.line({
              attributes: { style: "opacity: 0.4; transition: opacity 0.3s;" },
            }).range(line.from),
          );
        }
      }

      return Decoration.set(widgets);
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

/* ==========================================================================
   PART 6: FRONTMATTER STYLING
   Detects and styles YAML frontmatter blocks as code
   ========================================================================== */

/**
 * Detects frontmatter blocks and applies code-like styling
 * Frontmatter is the YAML block between --- delimiters at the start of the document
 */
const frontmatterStyling = ViewPlugin.fromClass(
  class {
    decorations;

    constructor(view) {
      this.decorations = this.buildDecorations(view);
    }

    update(update) {
      // Only rebuild on document changes, not viewport changes (frontmatter is always at start)
      if (update.docChanged) {
        this.decorations = this.buildDecorations(update.view);
      }
    }

    buildDecorations(view) {
      const { state } = view;
      const decorations = [];

      // Only check the first chunk of the document for frontmatter for performance.
      // Frontmatter must be at the very start of the document.
      const INITIAL_CHECK_LENGTH = 500;
      const MAX_CHECK_LENGTH = 1000;
      const firstCheckLength = Math.min(INITIAL_CHECK_LENGTH, state.doc.length);
      let frontmatterSource = state.doc.sliceString(0, firstCheckLength);

      // Frontmatter pattern: ---\n...\n--- (with optional trailing newline)
      // Supports both Unix (\n) and Windows (\r\n) line endings
      // Note: Per YAML spec, frontmatter must start at position 0 (no leading whitespace/BOM)
      const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
      let frontmatterMatch = frontmatterSource.match(FRONTMATTER_PATTERN);

      // Handle boundary case where the closing `---` delimiter might fall just
      // beyond the initial check length. If we appear to be in a frontmatter
      // block and haven't found the closing delimiter yet, extend the search
      // up to MAX_CHECK_LENGTH.
      if (
        !frontmatterMatch &&
        state.doc.length > firstCheckLength &&
        frontmatterSource.startsWith("---")
      ) {
        const extendedCheckLength = Math.min(
          MAX_CHECK_LENGTH,
          state.doc.length,
        );
        frontmatterSource = state.doc.sliceString(0, extendedCheckLength);
        frontmatterMatch = frontmatterSource.match(FRONTMATTER_PATTERN);
      }

      if (!frontmatterMatch) {
        return Decoration.none;
      }

      const frontmatterEnd = frontmatterMatch[0].length;

      // Calculate the last line of the frontmatter block for efficient iteration.
      // Clamp to the document length and bail out if we somehow end up before start.
      const safeEndPos = Math.min(frontmatterEnd, state.doc.length) - 1;
      if (safeEndPos < 0) {
        // Empty document or degenerate match: nothing to decorate.
        return Decoration.none;
      }
      const endLineNum = state.doc.lineAt(safeEndPos).number;

      // Apply line decorations to each line in the frontmatter block
      for (let lineNum = 1; lineNum <= endLineNum; lineNum++) {
        const line = state.doc.line(lineNum);
        const lineText = line.text;

        // Style delimiter lines (---) differently
        if (lineText.trim() === "---") {
          decorations.push(
            Decoration.line({
              class: "cm-frontmatter-delimiter",
            }).range(line.from),
          );
        } else {
          // Style content lines as code
          decorations.push(
            Decoration.line({
              class: "cm-frontmatter-block",
            }).range(line.from),
          );
        }
      }

      return Decoration.set(decorations);
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

/* ==========================================================================
   PART 7: SMART INPUT RULES
   Auto-formatting based on typing patterns
   ========================================================================== */

/**
 * Converts typing patterns into formatted markdown
 */
const smartInputRules = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged) return tr;

  const changes = [];

  tr.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    const insertedText = inserted.toString();
    const pos = fromB;

    // Rule 1: "- " at start of line becomes bullet
    if (
      insertedText === " " &&
      tr.startState.doc.sliceString(pos - 2, pos - 1) === "-"
    ) {
      const lineStart = tr.startState.doc.lineAt(pos - 1).from;
      if (pos - 1 === lineStart) {
        // This is the start of a line, keep the "- " for markdown
        return;
      }
    }

    // Rule 2: "> " at start of line for blockquotes
    if (
      insertedText === " " &&
      tr.startState.doc.sliceString(pos - 2, pos - 1) === ">"
    ) {
      // Mark as blockquote (visual only, keep the >)
      return;
    }

    // Rule 3: Triple backticks creates code block
    if (
      insertedText === "`" &&
      tr.startState.doc.sliceString(pos - 3, pos - 1) === "``"
    ) {
      changes.push({
        from: pos,
        insert: "\n\n```",
      });
    }
  });

  if (changes.length > 0) {
    return [tr, { changes }];
  }

  return tr;
});

/* ==========================================================================
   PART 8: THE PRESETS
   Two distinct configurations: Mechanic (raw) and Weaver (beautiful)
   ========================================================================== */

/**
 * The Mechanic Preset: Raw, visible syntax, for technical users
 */
export function mechanicPreset(options = {}) {
  return [
    standardTheme,
    markdown({ base: markdownLanguage }),
    yaml(),
    EditorView.lineWrapping,
    // Line numbers visible
    EditorView.theme({
      ".cm-gutters": {
        display: "block",
      },
      "&": {
        fontFamily: "var(--font-monospace)",
      },
    }),
    // Add frontmatter styling for Mechanic mode
    frontmatterStyling,
    // Add smart paste for URL -> markdown link magic
    smartPasteExtension,
    ...(options.extensions || []),
  ];
}

/**
 * The Weaver Preset: Hidden syntax, beautiful typography
 *
 * NOTE: frontmatter is intentionally left raw in the document so authors
 * can see and edit YAML directly. We apply visual styling via CSS decorations.
 */
export function weaverPreset(options = {}) {
  const extensions = [
    standardTheme,
    markdown({ base: markdownLanguage }),
    yaml(),
    EditorView.lineWrapping,
    smartInputRules,
    // Add smart paste for URL -> markdown link magic
    smartPasteExtension,

    // Hide line numbers
    EditorView.theme({
      ".cm-gutters": {
        display: "none",
      },
    }),
  ];

  // Optional features (enabled by default)
  if (options.livePreview !== false) {
    extensions.push(hideMarkdownSyntax);
  }

  // Add frontmatter styling (can be disabled with frontmatterStyling: false)
  if (options.frontmatterStyling !== false) {
    extensions.push(frontmatterStyling);
  }

  if (options.typewriterScrolling) {
    extensions.push(typewriterScrolling);
  }

  if (options.zenMode) {
    extensions.push(zenFocusMode);
  }

  // Custom extensions
  if (options.extensions) {
    extensions.push(...options.extensions);
  }

  return extensions;
}

/* ==========================================================================
   PART 9: MODE SWITCHING
   Toggle between mechanic and weaver modes
   ========================================================================== */

export const viewModeEffect = StateEffect.define();

export const viewModeField = StateField.define({
  create: () => "weaver",
  update(value, tr) {
    for (let effect of tr.effects) {
      if (effect.is(viewModeEffect)) {
        return effect.value;
      }
    }
    return value;
  },
});

/**
 * Toggles between mechanic and weaver modes
 */
export function toggleViewMode(view) {
  const currentMode = view.state.field(viewModeField);
  const newMode = currentMode === "weaver" ? "mechanic" : "weaver";

  // Broadcast the mode change
  view.dispatch({
    effects: viewModeEffect.of(newMode),
  });

  // Reconfigure the editor with the new preset.
  // IMPORTANT: ensure the viewModeField remains present after reconfigure.
  const newPreset = newMode === "weaver" ? weaverPreset() : mechanicPreset();

  // newPreset should be an array of extensions; include viewModeField to keep it in state.
  const reconfigExtensions = Array.isArray(newPreset)
    ? [...newPreset, viewModeField]
    : [newPreset, viewModeField];

  view.dispatch({
    effects: StateEffect.reconfigure.of(reconfigExtensions),
  });

  return newMode;
}
