"use strict";

const { SuggestModal } = require("obsidian");
const { Decoration, ViewPlugin } = require("@codemirror/view");
const { escapeRegex } = require("./mentions-utils.js");
const { createMentionLink } = require("./mentions.js");

let ghostLinksRevision = 0;

function bumpGhostLinksRevision() {
  ghostLinksRevision++;
  return ghostLinksRevision;
}

// ─── Option A: Ghost Links (CodeMirror Extension) ────────────────────────────

const ghostLinksPlugin = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.lastRevision = ghostLinksRevision;
      this.decorations = Decoration.none;
      this.view = view;
      this.buildDecorations(view);
    }

    update(update) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        this.lastRevision !== ghostLinksRevision
      ) {
        this.lastRevision = ghostLinksRevision;
        this.buildDecorations(update.view);
      }
    }

    buildDecorations(view) {
      const isEnabled = window.stndMyceliumSettings?.enableGhostLinks;
      if (!isEnabled) {
        this.decorations = Decoration.none;
        return;
      }

      const suggestions = window.stndMyceliumCache || [];
      if (!suggestions || suggestions.length === 0) {
        this.decorations = Decoration.none;
        return;
      }

      // Sort suggestions by length descending (longest phrase matches first)
      const sortedSuggestions = [...suggestions].sort(
        (a, b) => (b.term?.length || 0) - (a.term?.length || 0)
      );

      const builder = [];
      const matchedRanges = []; // Track occupied ranges to avoid overlapping decorations in CM6

      // Determine frontmatter end offset if any
      let fmEndOffset = -1;
      const app = view.app || window.app;
      const activeFile = app?.workspace?.getActiveFile();
      if (activeFile && app?.metadataCache) {
        const cache = app.metadataCache.getFileCache(activeFile);
        if (cache?.frontmatterPosition) {
          fmEndOffset = cache.frontmatterPosition.end.offset;
        }
      }

      for (let { from, to } of view.visibleRanges) {
        const text = view.state.doc.sliceString(from, to);
        if (!text) continue;

        for (const sug of sortedSuggestions) {
          if (activeFile && sug.file?.path === activeFile.path) continue;
          const term = sug.term;
          if (!term || term.length < 2) continue;

          const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
          let match;
          while ((match = regex.exec(text)) !== null) {
            const start = from + match.index;
            const end = start + match[0].length;

            // 1. Skip if within YAML frontmatter
            if (fmEndOffset > -1 && start < fmEndOffset) {
              continue;
            }

            // 2. Skip if already inside a markdown or wikilink [[...]] or [...]()
            const searchWindowStart = Math.max(0, start - 150);
            const searchWindowEnd = Math.min(view.state.doc.length, end + 150);
            const context = view.state.doc.sliceString(searchWindowStart, searchWindowEnd);
            const relStart = start - searchWindowStart;
            const relEnd = relStart + match[0].length;
            const before = context.slice(0, relStart);
            const after = context.slice(relEnd);

            if (before.lastIndexOf("[[") > before.lastIndexOf("]]") && after.indexOf("]]") !== -1) {
              continue;
            }
            if (before.lastIndexOf("[") > before.lastIndexOf("]") && after.indexOf(")") !== -1) {
              continue;
            }

            // 3. Skip if overlapping with another already-matched longer term
            const overlaps = matchedRanges.some(
              (r) => (start >= r.start && start < r.end) || (end > r.start && end <= r.end) || (start <= r.start && end >= r.end)
            );
            if (overlaps) continue;

            matchedRanges.push({ start, end });

            builder.push(
              Decoration.mark({
                class: "mycelium-ghost-link",
                attributes: {
                  title: `🌱 Click to open ${sug.file.basename} · Alt+Click to link`,
                  "data-target": sug.file.path,
                  "data-term": term,
                  "data-basename": sug.file.basename,
                },
              }).range(start, end)
            );
          }
        }
      }

      builder.sort((a, b) => a.from - b.from || a.to - b.to);
      this.decorations = Decoration.set(builder);
    }
  },
  {
    decorations: (v) => v.decorations,
    eventHandlers: {
      click: (e, view) => {
        const target = e.target.closest(".mycelium-ghost-link");
        if (!target) return false;

        const targetPath = target.getAttribute("data-target");
        const term = target.getAttribute("data-term");
        const basename = target.getAttribute("data-basename") || target.textContent;
        if (!targetPath || !term) return false;

        const app = view.app || window.app;
        const file = app.vault.getAbstractFileByPath(targetPath);
        const activeFile = app.workspace.getActiveFile();
        if (!file || !activeFile) return false;

        // Desktop: Alt+Click links immediately
        if (e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          createMentionLink(app, activeFile, { file, term });
          return true;
        }

        // Mobile: Tap opens native action menu to link
        const { Menu, Platform } = require("obsidian");
        if (Platform.isMobile) {
          e.preventDefault();
          e.stopPropagation();
          const menu = new Menu();
          menu.addItem((item) => {
            item
              .setTitle(`Lier [[${basename}]]`)
              .setIcon("link")
              .onClick(() => {
                createMentionLink(app, activeFile, { file, term });
              });
          });
          menu.showAtMouseEvent(e);
          return true;
        }

        // Desktop: plain click just navigates to the mentioned note,
        // it never edits the current file (that's what Alt+Click is for).
        e.preventDefault();
        e.stopPropagation();
        app.workspace.getLeaf(e.ctrlKey || e.metaKey).openFile(file);
        return true;
      },
    },
  }
);

// ─── Option B: Linking Modal ─────────────────────────────────────────────────

class LinkingModal extends SuggestModal {
  constructor(app, activeFile, suggestions) {
    super(app);
    this.activeFile = activeFile;
    this.suggestions = suggestions;
    this.setPlaceholder("Select a concept to link...");
  }

  getSuggestions(query) {
    return this.suggestions.filter((s) =>
      s.file.basename.toLowerCase().includes(query.toLowerCase()) ||
      s.term.toLowerCase().includes(query.toLowerCase())
    );
  }

  renderSuggestion(suggestion, el) {
    el.createEl("div", { text: suggestion.file.basename, cls: "link-suggest-title" });
    el.createEl("small", { text: `Found mention: "${suggestion.term}"`, cls: "link-suggest-desc" });
  }

  async onChooseSuggestion(suggestion) {
    await createMentionLink(this.app, this.activeFile, suggestion);
  }
}

// ─── Reading View: Inline Ghost Links ─────────────────────────────────────────
// DOM equivalent of the CM6 ghostLinksPlugin above, for Reading View where
// there is no CodeMirror instance to attach decorations to.

function applyGhostLinksToTextNode(node, sortedSuggestions) {
  const text = node.nodeValue;
  const matches = [];

  for (const sug of sortedSuggestions) {
    const regex = new RegExp(`\\b${escapeRegex(sug.term)}\\b`, "gi");
    let m;
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = matches.some((r) => start < r.end && end > r.start);
      if (!overlaps) matches.push({ start, end, sug, text: m[0] });
    }
  }
  if (!matches.length) return;

  matches.sort((a, b) => a.start - b.start);

  const frag = document.createDocumentFragment();
  let cursor = 0;
  for (const m of matches) {
    if (m.start > cursor) {
      frag.appendChild(document.createTextNode(text.slice(cursor, m.start)));
    }
    const span = document.createElement("span");
    span.className = "mycelium-ghost-link";
    span.textContent = m.text;
    span.setAttribute("title", `🌱 Click to open ${m.sug.file.basename}`);
    span.setAttribute("data-target", m.sug.file.path);
    span.setAttribute("data-term", m.sug.term);
    span.setAttribute("data-basename", m.sug.file.basename);
    frag.appendChild(span);
    cursor = m.end;
  }
  if (cursor < text.length) {
    frag.appendChild(document.createTextNode(text.slice(cursor)));
  }

  node.parentNode.replaceChild(frag, node);
}

function applyReadingGhostLinks(root, suggestions) {
  const sortedSuggestions = [...suggestions]
    .filter((s) => s.term && s.term.length >= 2)
    .sort((a, b) => (b.term?.length || 0) - (a.term?.length || 0));
  if (!sortedSuggestions.length) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const val = node.nodeValue;
      if (!val || !val.trim()) return NodeFilter.FILTER_REJECT;
      let p = node.parentElement;
      while (p) {
        const tag = p.tagName;
        if (tag === "A" || tag === "CODE" || tag === "PRE" || tag === "BUTTON") {
          return NodeFilter.FILTER_REJECT;
        }
        if (
          p.classList?.contains("mycelium-ghost-link") ||
          p.classList?.contains("mycelium-compost-footer") ||
          p.classList?.contains("bases-view") ||
          p.classList?.contains("block-language-base") ||
          p.classList?.contains("mod-bases") ||
          p.classList?.contains("bases-embed") ||
          p.getAttribute?.("data-type") === "bases"
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        if (p === root) break;
        p = p.parentElement;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes = [];
  let n;
  while ((n = walker.nextNode())) textNodes.push(n);

  for (const node of textNodes) {
    applyGhostLinksToTextNode(node, sortedSuggestions);
  }
}

module.exports = {
  ghostLinksPlugin,
  LinkingModal,
  applyGhostLinksToTextNode,
  applyReadingGhostLinks,
  bumpGhostLinksRevision,
};
