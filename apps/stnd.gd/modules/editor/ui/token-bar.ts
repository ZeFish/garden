// @ts-nocheck
/**
 * Token Bar — Inline frontmatter token widgets for CodeMirror
 *
 * Enhances the YAML frontmatter block with:
 * - Color swatches next to color token values (click to pick)
 * - A ghost "+" button before the closing --- to add new tokens
 * - A reset button to strip all token keys
 *
 * The document is the interface.
 */

import {
  EditorView,
  ViewPlugin,
  Decoration,
  WidgetType,
} from "@codemirror/view";
import type { ViewUpdate, DecorationSet } from "@codemirror/view";

import {
  KNOWN_TOKENS_SET,
  RAW_SANITIZER_MAP,
  TOKEN_GROUPS,
  QUOTED_TOKEN_SET,
} from "@stnd/utils/theme-tokens";

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

/** Find frontmatter fence boundaries (line numbers, 1-based). */
function findFrontmatter(state) {
  let startLine = -1;
  let endLine = -1;
  const maxScan = Math.min(state.doc.lines, 50);
  for (let i = 1; i <= maxScan; i++) {
    const text = state.doc.line(i).text.trim();
    if (text === "---") {
      if (startLine === -1) startLine = i;
      else { endLine = i; break; }
    }
  }
  return startLine !== -1 && endLine !== -1 ? { startLine, endLine } : null;
}

/** Parse a frontmatter line into { key, value, valueFrom, valueTo } or null. */
function parseFmLine(line) {
  const m = line.text.match(/^([a-z][a-z0-9-]*)\s*:\s*(.*)$/);
  if (!m) return null;
  const key = m[1];
  const rawValue = m[2].trim();
  // Compute absolute positions of the value portion
  const valueStart = line.text.indexOf(m[2], m[1].length + 1);
  const valueFrom = line.from + valueStart;
  const valueTo = line.from + valueStart + m[2].length;
  return { key, value: rawValue, valueFrom, valueTo };
}

/** Strip quotes from a value string. */
function unquote(v) {
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
    return v.slice(1, -1);
  return v;
}

/** Get a sensible default value for a token key. */
function defaultForToken(key) {
  // Check group defaults first
  for (const g of TOKEN_GROUPS) {
    if (g.defaults && g.defaults[key]) return g.defaults[key];
  }
  // Fallback by type
  if (QUOTED_TOKEN_SET.has(key)) return '"Inter"';
  const type = RAW_SANITIZER_MAP.get(key);
  if (type === "color") return '"#888888"';
  if (type === "number") return "1";
  return '""';
}

// ═══════════════════════════════════════════════════════════════════
// WIDGET: Color Swatch
// ═══════════════════════════════════════════════════════════════════

class ColorSwatchWidget extends WidgetType {
  constructor(readonly color: string, readonly lineNumber: number) {
    super();
  }

  eq(other: ColorSwatchWidget) {
    return this.color === other.color && this.lineNumber === other.lineNumber;
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement("span");
    wrap.className = "cm-token-swatch";

    const dot = document.createElement("span");
    dot.className = "cm-token-swatch-dot";
    dot.style.backgroundColor = unquote(this.color);

    const input = document.createElement("input");
    input.type = "color";
    input.className = "cm-token-swatch-input";
    // Try to set initial value
    try {
      const hex = colorToHex(unquote(this.color));
      if (hex) input.value = hex;
    } catch {}

    dot.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      input.click();
    });

    input.addEventListener("input", () => {
      const newHex = input.value;
      dot.style.backgroundColor = newHex;

      // Re-parse the line from current state to get fresh positions
      const state = view.state;
      if (this.lineNumber > state.doc.lines) return;
      const line = state.doc.line(this.lineNumber);
      const parsed = parseFmLine(line);
      if (!parsed) return;

      const quoted = `"${newHex}"`;
      view.dispatch({
        changes: { from: parsed.valueFrom, to: parsed.valueTo, insert: quoted },
      });
    });

    wrap.appendChild(dot);
    wrap.appendChild(input);
    return wrap;
  }

  ignoreEvent(e: Event) { return true; }
}

/** Best-effort hex conversion for CSS colors. */
function colorToHex(cssColor) {
  if (!cssColor) return null;
  if (/^#[0-9a-f]{6}$/i.test(cssColor)) return cssColor;
  if (/^#[0-9a-f]{3}$/i.test(cssColor)) {
    return "#" + cssColor[1] + cssColor[1] + cssColor[2] + cssColor[2] + cssColor[3] + cssColor[3];
  }
  // Resolve via temporary element
  const tmp = document.createElement("div");
  tmp.style.color = cssColor;
  tmp.style.display = "none";
  document.body.appendChild(tmp);
  const resolved = getComputedStyle(tmp).color;
  document.body.removeChild(tmp);
  const m = resolved.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return null;
  return "#" + [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, "0")).join("");
}

// ═══════════════════════════════════════════════════════════════════
// WIDGET: Add Token (+) Button
// ═══════════════════════════════════════════════════════════════════

// Module-level dropdown ref so it persists across widget rebuilds
let activeDropdown: HTMLElement | null = null;
let cleanupDropdown: (() => void) | null = null;

function closeDropdown() {
  if (cleanupDropdown) {
    cleanupDropdown();
    cleanupDropdown = null;
  }
  if (activeDropdown) {
    activeDropdown.remove();
    activeDropdown = null;
  }
}

class AddTokenWidget extends WidgetType {
  constructor(
    readonly closingLineFrom: number,
    readonly existingKeys: Set<string>,
  ) {
    super();
  }

  eq(other: AddTokenWidget) {
    if (this.existingKeys.size !== other.existingKeys.size) return false;
    for (const k of this.existingKeys) {
      if (!other.existingKeys.has(k)) return false;
    }
    return true;
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement("span");
    wrap.className = "cm-token-add";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "+ token";
    btn.title = "Add a design token";

    let lastMousedownTime = 0;

    const toggle = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();

      if (activeDropdown) {
        closeDropdown();
        return;
      }

      openDropdown();
    };

    btn.addEventListener("mousedown", (e) => {
      lastMousedownTime = Date.now();
      toggle(e);
    });

    btn.addEventListener("click", (e) => {
      if (Date.now() - lastMousedownTime < 400) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      toggle(e);
    });

    const openDropdown = () => {
      closeDropdown();

      try {
        const dropdown = document.createElement("div");
        dropdown.className = "cm-token-dropdown";
        // Explicit inline styles to ensure proper floating and styling regardless of scoping
        dropdown.style.position = "fixed";
        dropdown.style.zIndex = "100000";
        dropdown.style.boxSizing = "border-box";
        dropdown.style.background = "var(--color-background, #fff)";
        dropdown.style.color = "var(--color-foreground, #1c1917)";
        dropdown.style.border = "var(--border, 1px solid rgba(0,0,0,0.15))";
        dropdown.style.borderRadius = "var(--radius, 6px)";
        dropdown.style.boxShadow = "var(--shadow-lg, 0 10px 30px rgba(0,0,0,0.2))";
        dropdown.style.padding = "var(--space-d4, 0.5rem)";
        dropdown.style.maxHeight = "320px";
        dropdown.style.overflowY = "auto";
        dropdown.style.minWidth = "220px";
        dropdown.style.fontFamily = "var(--font-monospace, monospace)";
        dropdown.style.fontSize = "var(--scale-d3, 0.75rem)";
        activeDropdown = dropdown;

        // Build grouped list
        let totalAvailable = 0;
        for (const group of TOKEN_GROUPS) {
          const available = group.keys.filter((k) => !this.existingKeys.has(k));
          if (available.length === 0) continue;

          const header = document.createElement("div");
          header.className = "cm-token-group-title";
          header.textContent = group.title;
          dropdown.appendChild(header);

          for (const key of available) {
            totalAvailable++;
            const option = document.createElement("button");
            option.type = "button";
            option.className = "cm-token-option";

            const label = document.createElement("span");
            label.textContent = key;

            // Subtle type hint
            const type = RAW_SANITIZER_MAP.get(key);
            if (type === "color") {
              const dot = document.createElement("span");
              dot.className = "cm-token-option-dot";
              dot.textContent = "●";
              option.appendChild(dot);
            }
            option.appendChild(label);

            let handled = false;
            const onSelect = (ev: Event) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (handled) return;
              handled = true;

              const val = defaultForToken(key);
              const insertText = `${key}: ${val}\n`;

              // Re-read closing line position from current state
              const fm = findFrontmatter(view.state);
              if (!fm) {
                closeDropdown();
                return;
              }
              const closingLine = view.state.doc.line(fm.endLine);

              view.dispatch({
                changes: {
                  from: closingLine.from,
                  to: closingLine.from,
                  insert: insertText,
                },
              });
              closeDropdown();
              view.focus();
            };

            option.addEventListener("mousedown", onSelect);
            option.addEventListener("click", onSelect);

            dropdown.appendChild(option);
          }
        }

        if (totalAvailable === 0) {
          const empty = document.createElement("div");
          empty.className = "cm-token-group-title";
          empty.textContent = "All tokens added";
          dropdown.appendChild(empty);
        }

        document.body.appendChild(dropdown);

        // Position the dropdown
        const rect = btn.getBoundingClientRect();
        const dropRect = dropdown.getBoundingClientRect();

        let top = rect.bottom + 4;
        const spaceBelow = window.innerHeight - rect.bottom - 16;
        const spaceAbove = rect.top - 16;

        if (dropRect.height > spaceBelow && spaceAbove > spaceBelow) {
          top = Math.max(8, rect.top - dropRect.height - 4);
        } else {
          top = Math.min(top, window.innerHeight - dropRect.height - 8);
        }
        top = Math.max(8, top);

        let left = rect.left;
        if (left + dropRect.width > window.innerWidth - 16) {
          left = Math.max(8, window.innerWidth - dropRect.width - 16);
        }
        left = Math.max(8, left);

        dropdown.style.top = `${top}px`;
        dropdown.style.left = `${left}px`;

        // Listeners for outside click, Escape, and scroll
        const onClickOutside = (ev: MouseEvent) => {
          if (dropdown.contains(ev.target as Node) || btn.contains(ev.target as Node)) {
            return;
          }
          closeDropdown();
        };

        const onEsc = (ev: KeyboardEvent) => {
          if (ev.key === "Escape") {
            closeDropdown();
            view.focus();
          }
        };

        const onScroll = () => {
          closeDropdown();
        };

        requestAnimationFrame(() => {
          document.addEventListener("mousedown", onClickOutside);
          document.addEventListener("keydown", onEsc);
          window.addEventListener("scroll", onScroll, { passive: true, capture: true });
          window.addEventListener("resize", onScroll, { passive: true });
        });

        cleanupDropdown = () => {
          document.removeEventListener("mousedown", onClickOutside);
          document.removeEventListener("keydown", onEsc);
          window.removeEventListener("scroll", onScroll, { capture: true });
          window.removeEventListener("resize", onScroll);
        };
      } catch (err) {
        console.error("[TokenBar] dropdown error:", err);
        closeDropdown();
      }
    };

    wrap.appendChild(btn);
    return wrap;
  }

  ignoreEvent(e: Event) {
    return true;
  }
}

// ═══════════════════════════════════════════════════════════════════
// WIDGET: Reset Tokens Button
// ═══════════════════════════════════════════════════════════════════

class ResetTokenWidget extends WidgetType {
  constructor(readonly hasTokens: boolean) {
    super();
  }

  eq(other: ResetTokenWidget) {
    return this.hasTokens === other.hasTokens;
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement("span");
    wrap.className = "cm-token-reset";

    if (!this.hasTokens) return wrap; // Empty if no tokens to reset

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "reset";
    btn.title = "Remove all design tokens from frontmatter";

    let lastMousedown = 0;
    const handleReset = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();

      const fm = findFrontmatter(view.state);
      if (!fm) return;

      // Collect token line ranges to delete (in reverse order to keep positions stable)
      const changes = [];
      for (let i = fm.endLine - 1; i > fm.startLine; i--) {
        const line = view.state.doc.line(i);
        const parsed = parseFmLine(line);
        if (parsed && KNOWN_TOKENS_SET.has(parsed.key)) {
          // Delete entire line including newline
          const deleteFrom = line.from;
          const deleteTo = Math.min(line.to + 1, view.state.doc.length);
          changes.push({ from: deleteFrom, to: deleteTo });
        }
      }

      if (changes.length === 0) return;

      // Check if removing all tokens leaves an empty frontmatter
      const totalLines = fm.endLine - fm.startLine - 1;
      const nonTokenLines = totalLines - changes.length;

      if (nonTokenLines === 0) {
        // Remove entire frontmatter block + trailing newline
        const fmStart = view.state.doc.line(fm.startLine).from;
        let fmEnd = view.state.doc.line(fm.endLine).to;
        // Also consume trailing newlines after ---
        while (fmEnd < view.state.doc.length && view.state.doc.sliceString(fmEnd, fmEnd + 1) === "\n") {
          fmEnd++;
        }
        view.dispatch({ changes: { from: fmStart, to: fmEnd } });
      } else {
        view.dispatch({ changes });
      }

      // Clear inline styles that were set from the tokens
      document.documentElement.removeAttribute("style");
      view.focus();
    };

    btn.addEventListener("mousedown", (e) => {
      lastMousedown = Date.now();
      handleReset(e);
    });

    btn.addEventListener("click", (e) => {
      if (Date.now() - lastMousedown < 400) return;
      handleReset(e);
    });

    wrap.appendChild(btn);
    return wrap;
  }

  ignoreEvent(e: Event) { return true; }
}

// ═══════════════════════════════════════════════════════════════════
// VIEW PLUGIN
// ═══════════════════════════════════════════════════════════════════

export const tokenBarPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = this.build(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view);
      }
    }

    build(view: EditorView): DecorationSet {
      const { state } = view;
      const fm = findFrontmatter(state);
      if (!fm) return Decoration.none;

      const widgets = [];
      const existingKeys = new Set<string>();
      let hasTokens = false;

      // Parse each line inside the fences
      for (let i = fm.startLine + 1; i < fm.endLine; i++) {
        const line = state.doc.line(i);
        const parsed = parseFmLine(line);
        if (!parsed) continue;

        existingKeys.add(parsed.key);

        if (!KNOWN_TOKENS_SET.has(parsed.key)) continue;
        hasTokens = true;

        // Color swatch for color tokens
        const type = RAW_SANITIZER_MAP.get(parsed.key);
        if (type === "color") {
          widgets.push(
            Decoration.widget({
              widget: new ColorSwatchWidget(parsed.value, i),
              side: 1,
            }).range(line.to),
          );
        }
      }

      // Add "+" and "reset" buttons on the closing --- line (side-by-side)
      const closingLine = state.doc.line(fm.endLine);
      widgets.push(
        Decoration.widget({
          widget: new AddTokenWidget(closingLine.from, existingKeys),
          side: 1,
        }).range(closingLine.to),
      );
      widgets.push(
        Decoration.widget({
          widget: new ResetTokenWidget(hasTokens),
          side: 2, // After the + button
        }).range(closingLine.to),
      );

      return Decoration.set(widgets, true);
    }
  },
  { decorations: (v) => v.decorations },
);

/** Full token bar extension (plugin only — CSS lives in the theme). */
export const tokenBarExtension = tokenBarPlugin;
