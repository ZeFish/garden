"use strict";

const { Notice, MarkdownView } = require("obsidian");
const { escapeRegex, getSearchableContent } = require("./mentions-utils.js");
const {
  aliasCache,
  findOutgoingUnlinkedMentions,
  createMentionLink,
} = require("./mentions.js");
const {
  ghostLinksPlugin,
  LinkingModal,
  applyReadingGhostLinks,
  bumpGhostLinksRevision,
} = require("./ghost-links.js");
const { MyceliumSettingTab } = require("./settings-tab.js");

// ─── Option C: Compost Footer & Engine ───────────────────────────────────────

class MyceliumFeature {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;
    if (!plugin.settings.mycelium) {
      plugin.settings.mycelium = {
        enableGhostLinks: false,
        enableLinkingCommand: true,
        enableCompostFooter: false,
      };
    }
    this.settings = plugin.settings.mycelium;
  }

  // `precomputed` lets a caller that just ran the scan (the panel) hand over its
  // result instead of making us repeat a full-vault scan.
  // `force = true` forces re-rendering all views even if the cache didn't change (e.g. on toggle).
  async refreshSuggestions(precomputed = null, force = false) {
    // The cache only feeds ghost links and the compost footer. When both are off
    // (the default) a vault-wide scan + re-render of every preview is pure waste.
    const wanted =
      this.settings.enableGhostLinks || this.settings.enableCompostFooter;
    if (!force && !wanted && !(window.stndMyceliumCache || []).length) return;

    const activeFile = this.app.workspace.getActiveFile();
    let nextCache = [];
    if (!wanted || !activeFile || activeFile.extension !== "md") {
      nextCache = [];
    } else if (precomputed) {
      nextCache = precomputed;
    } else {
      nextCache = await findOutgoingUnlinkedMentions(
        this.app,
        activeFile,
        this.plugin
      );
    }

    const prevCache = window.stndMyceliumCache || [];
    const isSame =
      prevCache.length === nextCache.length &&
      prevCache.every(
        (item, i) =>
          item.term === nextCache[i]?.term &&
          item.file?.path === nextCache[i]?.file?.path
      );

    window.stndMyceliumCache = nextCache;

    // If suggestions haven't changed and refresh isn't forced, avoid touching the editor or DOM at all
    // to prevent cursor/scroll jitter and unnecessary reflows.
    if (!force && isSame) return;

    bumpGhostLinksRevision();

    // Notify CodeMirror views (editor/live preview) to re-render their decorations
    // with the fresh cache. Never call rerender(true) on previewMode: rerender(true)
    // blows away virtual scroll and resets the note scroll position.
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!(leaf.view instanceof MarkdownView)) return;
      if (leaf.view.editor?.cm) {
        try {
          leaf.view.editor.cm.dispatch({});
        } catch (e) {}
      }
      if (leaf.view.getMode?.() === "preview" && leaf.view.previewMode) {
        this.updateReadingGhostLinks(leaf);
        this.updateCompostFooter(leaf);
      }
    });
  }

  updateAllReadingGhostLinks() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (
        leaf.view instanceof MarkdownView &&
        leaf.view.getMode?.() === "preview" &&
        leaf.view.previewMode
      ) {
        this.updateReadingGhostLinks(leaf);
      }
    });
  }

  updateReadingGhostLinks(leaf) {
    if (!leaf?.view?.previewMode) return;
    const isEnabled = this.settings.enableGhostLinks;
    const container = leaf.view.previewMode.containerEl;
    if (!container) return;

    if (!isEnabled) {
      const spans = container.querySelectorAll(
        ".mycelium-ghost-link:not(.mycelium-compost-footer *)"
      );
      spans.forEach((span) => {
        const parent = span.parentNode;
        if (!parent) return;
        parent.replaceChild(document.createTextNode(span.textContent || ""), span);
        parent.normalize();
      });
      return;
    }

    const activeFile = this.app.workspace.getActiveFile();
    const file = leaf.view.file;
    if (!file || !activeFile || file.path !== activeFile.path) return;
    if (leaf.view.getViewType?.() === "bases") return;

    const suggestions = (window.stndMyceliumCache || []).filter(
      (sug) => sug.file?.path !== file.path
    );
    if (!suggestions.length) return;

    const renderer = leaf.view.previewMode.renderer;
    if (renderer?.sections) {
      for (const sec of renderer.sections) {
        if (sec !== renderer.footer && sec.el) {
          applyReadingGhostLinks(sec.el, suggestions);
        }
      }
    }
  }

  updateAllCompostFooters() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (
        leaf.view instanceof MarkdownView &&
        leaf.view.getMode?.() === "preview" &&
        leaf.view.previewMode
      ) {
        this.updateCompostFooter(leaf);
      }
    });
  }

  updateCompostFooter(leaf) {
    if (!leaf?.view?.previewMode) return;
    const renderer = leaf.view.previewMode.renderer;
    if (!renderer) return;

    // 1. Scrub any old/stale compost footers nested inside content sections by previous versions
    if (renderer.sections) {
      for (const sec of renderer.sections) {
        if (sec !== renderer.footer && sec.el) {
          const stale = sec.el.querySelectorAll(".mycelium-compost-footer");
          stale.forEach((el) => el.remove());
        }
      }
    }

    const activeFile = this.app.workspace.getActiveFile();
    const file = leaf.view.file;
    const isEnabled = this.settings.enableCompostFooter;
    const suggestions =
      isEnabled && file && activeFile && file.path === activeFile.path
        ? window.stndMyceliumCache || []
        : [];

    if (!isEnabled || suggestions.length === 0) {
      if (renderer.footer?.el) {
        const existing = renderer.footer.el.querySelector(".mycelium-compost-footer");
        if (existing) {
          existing.remove();
          renderer.footer.resetCompute?.();
          renderer.queueRender?.();
        }
      }
      // Also scrub any rogue/orphaned compost footers in preview container
      const stray = leaf.view.containerEl?.querySelectorAll(".mycelium-compost-footer");
      if (stray) stray.forEach((el) => el.remove());
      return;
    }

    // 2. Ensure renderer.footer exists
    if (!renderer.footer) {
      renderer.addFooter();
    }

    const footerEl = renderer.footer?.el;
    if (!footerEl) return;

    let container = footerEl.querySelector(".mycelium-compost-footer");
    if (!container) {
      container = document.createElement("div");
      container.className = "mycelium-compost-footer";
      footerEl.appendChild(container);
    } else {
      container.empty();
    }

    container.createEl("hr", { cls: "mycelium-footer-hr" });
    container.createEl("h4", {
      text: "Mycelium",
      cls: "mycelium-footer-title",
    });
    const grid = container.createEl("div", {
      cls: "mycelium-footer-grid",
    });

    for (const sug of suggestions) {
      const cell = grid.createEl("div", { cls: "mycelium-footer-item" });
      cell.createEl("span", {
        text: sug.file.basename,
        cls: "mycelium-ghost-link",
        attr: {
          title: `🌱 Click to open ${sug.file.basename} · Alt+Click to link`,
          "data-target": sug.file.path,
          "data-term": sug.term,
          "data-basename": sug.file.basename,
        },
      });
    }

    renderer.footer.resetCompute?.();
    renderer.queueRender?.();
  }

  async load() {
    window.stndMyceliumCache = [];
    window.stndMyceliumSettings = this.settings;
    window.stndMyceliumFeature = this;
    window.stndRefreshMycelium = (precomputed, force = false) =>
      this.refreshSuggestions(precomputed, force);

    // Initial cache population for current active file
    this.refreshSuggestions();

    this.plugin.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        const activeFile = this.app.workspace.getActiveFile();
        const currentPath = activeFile?.path || null;
        if (currentPath && currentPath === this._lastScannedFilePath) {
          return;
        }
        this._lastScannedFilePath = currentPath;
        if (this._leafChangeTimeout) clearTimeout(this._leafChangeTimeout);
        this._leafChangeTimeout = setTimeout(() => {
          this.refreshSuggestions();
        }, 500);
      })
    );

    this.plugin.registerEvent(
      this.app.workspace.on("layout-change", () => {
        if (this._layoutCompostTimeout) clearTimeout(this._layoutCompostTimeout);
        this._layoutCompostTimeout = setTimeout(() => {
          this.updateAllCompostFooters();
        }, 400);
      })
    );

    this.plugin.registerEvent(
      this.app.workspace.on("file-open", () => {
        this.updateAllCompostFooters();
      })
    );

    this.plugin.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        aliasCache.delete(file.path);
        const activeFile = this.app.workspace.getActiveFile();
        if (activeFile && file.path === activeFile.path) {
          if (this.cacheTimeout) clearTimeout(this.cacheTimeout);
          this.cacheTimeout = setTimeout(() => this.refreshSuggestions(), 1500);
        }
      })
    );

    this.plugin.registerEvent(
      this.app.vault.on("delete", (file) => {
        aliasCache.delete(file.path);
      })
    );

    this.plugin.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        aliasCache.delete(oldPath);
        aliasCache.delete(file.path);
      })
    );

    this.plugin.registerEditorExtension(ghostLinksPlugin);

    const isLinkingEnabled = this.settings.enableLinkingCommand ?? this.settings.enableGraftingCommand;
    if (isLinkingEnabled) {
      this.plugin.addCommand({
        id: "mycelium-link-mentions",
        name: "Tend the Mycelium (Link mentions)",
        callback: async () => {
          const activeFile = this.app.workspace.getActiveFile();
          if (!activeFile || activeFile.extension !== "md") {
            new Notice("Open a markdown note to tend the mycelium.");
            return;
          }
          new Notice("Scanning for roots...");
          const suggestions = await findOutgoingUnlinkedMentions(
            this.app,
            activeFile,
            this.plugin
          );
          if (suggestions.length === 0) {
            new Notice("No unlinked mentions found.");
            return;
          }
          new LinkingModal(this.app, activeFile, suggestions).open();
        },
      });
    }

    // ─── Reading View: clean up any stale compost footers in content sections ───
    // A document footer belongs in the view's footer section (mod-footer), never
    // nested inside an individual paragraph, code block, or heading. This post-processor
    // purely acts as a defensive broom: if a section was previously cached with a nested
    // footer, strip it immediately.
    this.plugin.registerMarkdownPostProcessor((el) => {
      try {
        const stale = el.querySelectorAll(".mycelium-compost-footer");
        if (stale.length > 0) {
          stale.forEach((f) => f.remove());
        }
      } catch (e) {
        console.error("[Standard] Mycelium section cleanup error", e);
      }
    });

    // ─── Reading View: inline ghost links (mirrors the CM6 editor decoration) ──
    this.plugin.registerMarkdownPostProcessor((el, ctx) => {
      try {
        if (!this.settings.enableGhostLinks) return;

        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.path !== ctx.sourcePath) return;

        const suggestions = window.stndMyceliumCache || [];
        if (!suggestions.length) return;

        applyReadingGhostLinks(el, suggestions);
      } catch (e) {
        console.error("[Standard] Mycelium reading-view ghost links failed", e);
      }
    });

    this.plugin.registerDomEvent(document, "click", (evt) => {
      const target = evt.target?.closest?.(".mycelium-ghost-link");
      if (!target) return;
      // The CM6 extension already handles clicks inside the editor; only
      // handle reading-view spans here to avoid double-firing.
      if (!target.closest(".markdown-reading-view") && !target.closest(".markdown-preview-view")) {
        return;
      }

      const targetPath = target.getAttribute("data-target");
      if (!targetPath) return;

      const file = this.app.vault.getAbstractFileByPath(targetPath);
      if (!file) return;

      evt.preventDefault();
      evt.stopPropagation();

      // Same convention as the editor: Alt+Click links the mention into the
      // current note, a plain click just navigates to it (reading view only
      // edits the file on explicit intent, never as a side effect of reading).
      if (evt.altKey) {
        const term = target.getAttribute("data-term");
        const activeFile = this.app.workspace.getActiveFile();
        if (term && activeFile) {
          createMentionLink(this.app, activeFile, { file, term });
        }
        return;
      }

      this.app.workspace.getLeaf(evt.ctrlKey || evt.metaKey).openFile(file);
    });
  }

  async unload() {
    if (this._leafChangeTimeout) clearTimeout(this._leafChangeTimeout);
    if (this._layoutCompostTimeout) clearTimeout(this._layoutCompostTimeout);
    if (this.cacheTimeout) clearTimeout(this.cacheTimeout);
    aliasCache.clear();
  }
}

module.exports = {
  MyceliumFeature,
  MyceliumSettingTab,
  findOutgoingUnlinkedMentions,
  createMentionLink,
  graftLink: createMentionLink,
  escapeRegex,
  getSearchableContent,
};
