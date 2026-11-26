"use strict";

const obsidian_1 = require("obsidian");
const {
  findOutgoingUnlinkedMentions,
  createMentionLink,
} = require("../../mycelium/index.js");
const { getNoteFrontmatter } = require("../../../utils/frontmatter");

module.exports = {
  _getFileTags(file) {
    const fm = getNoteFrontmatter(this.plugin.app, file);
    const cache = this.plugin.app.metadataCache.getFileCache(file);
    const tags = [];
    if (cache?.tags) {
      tags.push(...cache.tags.map((t) => t.tag.toLowerCase().replace(/^#/, "")));
    }
    if (fm?.tags) {
      const ft = fm.tags;
      if (Array.isArray(ft)) {
        tags.push(...ft.map((t) => String(t).toLowerCase().replace(/^#/, "")));
      } else if (typeof ft === "string") {
        tags.push(
          ...ft
            .split(",")
            .map((t) => t.trim().toLowerCase().replace(/^#/, "")),
        );
      }
    }
    return tags;
  },

  async _addTagToFile(file, tag) {
    const clean = tag.replace(/^#/, "");
    await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
      let tags = fm.tags || [];
      if (typeof tags === "string") tags = tags.split(",").map((s) => s.trim());
      if (!tags.includes(clean)) {
        tags.push(clean);
        fm.tags = tags;
      }
    });
  },

  async _removeTagFromFile(file, tag) {
    const clean = tag.replace(/^#/, "");
    await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
      let tags = fm.tags || [];
      if (typeof tags === "string") tags = tags.split(",").map((s) => s.trim());
      fm.tags = tags.filter((t) => t !== clean);
    });
  },

  async refreshLinksData() {
    window.stndPanelRefreshLinks = () => this.refreshLinksData();
    const activeFile = this.plugin.app.workspace.getActiveFile();
    if (!activeFile) {
      this.linksData = null;
      return;
    }
    this.isLoadingLinks = true;
    this.render();
    try {
      // 1. Incoming linked mentions (Backlinks)
      const incoming = [];
      const resolvedLinks = this.plugin.app.metadataCache.resolvedLinks || {};
      for (const sourcePath in resolvedLinks) {
        if (sourcePath !== activeFile.path && resolvedLinks[sourcePath]?.[activeFile.path]) {
          const file = this.plugin.app.vault.getAbstractFileByPath(sourcePath);
          if (file) incoming.push(file);
        }
      }

      // 2. Unlinked mentions via Mycelium (with excluded folders filtered)
      const unlinked = await findOutgoingUnlinkedMentions(
        this.plugin.app,
        activeFile,
        this.plugin,
      );

      // Keep the ghost-link editor cache in sync so decorations never lag
      // behind what this panel just found.
      if (typeof window.stndRefreshMycelium === "function") {
        window.stndRefreshMycelium(unlinked);
      }

      this.linksData = {
        incoming,
        unlinked,
        file: activeFile,
      };
    } catch (e) {
      console.error("[Standard] Error loading links data", e);
    } finally {
      this.isLoadingLinks = false;
      this.render();
    }
  },

  _renderHypheInquiries(container, activeFile) {
    const card = container.createEl("div", { cls: "stnd-resonances-card stnd-inquiries-card" });

    const header = card.createEl("div", { cls: "stnd-inquiries-header" });
    const title = header.createEl("span", { cls: "stnd-inquiries-title" });
    title.setText("🦉 Hyphe (AI Thinker)");

    const cached = this.inquiryCache.get(activeFile.path);

    const askBtn = header.createEl("button", {
      cls: "stnd-inquiries-btn mod-cta",
      text: cached?.questions?.length ? "Ask again" : "Ask Hyphe",
    });
    if (cached?.isLoading) {
      askBtn.disabled = true;
      askBtn.setText("Reflecting...");
    }

    askBtn.addEventListener("click", async () => {
      await this.triggerHypheInquiry(activeFile);
    });

    if (cached?.isLoading) {
      const loading = card.createEl("div", { cls: "stnd-inquiry-loading" });
      loading.style.cssText =
        "font-size: var(--font-ui-smaller); color: var(--text-muted); font-style: italic; padding: 6px 0;";
      loading.setText("Hyphe is reading your note and framing questions...");
      return;
    }

    if (cached?.error) {
      const errEl = card.createEl("div", { cls: "stnd-inquiry-error" });
      errEl.style.cssText = "font-size: 11px; color: var(--color-red); margin-top: 4px;";
      errEl.setText(`Error: ${cached.error}`);
      return;
    }

    if (cached?.questions?.length > 0) {
      const list = card.createEl("div", { cls: "stnd-inquiries-list" });
      for (const q of cached.questions) {
        const box = list.createEl("div", { cls: "stnd-inquiry-box" });
        const qText = box.createEl("span", { cls: "stnd-inquiry-text" });
        qText.setText(q);

        const addBtn = box.createEl("button", {
          cls: "stnd-inquiry-action-btn",
          text: "+ Add to note",
        });
        addBtn.addEventListener("click", async () => {
          await this.appendInquiryToNote(activeFile, q);
        });
      }
    } else {
      const placeholder = card.createEl("p", {
        cls: "stnd-inquiry-placeholder",
        text: "Ask Hyphe (AI) for Socratic questions to challenge your assumptions and uncover unexamined angles on this note.",
      });
      placeholder.style.cssText =
        "font-size: 11px; color: var(--text-faint); margin: 4px 0 0 0; line-height: 1.4;";
    }
  },

  _renderPublicResonances(container, activeFile) {
    const fm = getNoteFrontmatter(this.plugin.app, activeFile);
    const isConfirmedOnline =
      !!fm["garden-url"] ||
      !!fm.url_public ||
      fm.published === true ||
      fm.published === "true";

    const card = container.createEl("div", { cls: "stnd-resonances-card stnd-network-card" });

    const header = card.createEl("div", { cls: "stnd-inquiries-header" });
    const title = header.createEl("span", { cls: "stnd-inquiries-title" });
    title.setText("🌐 Network Echoes");

    if (!isConfirmedOnline) {
      const draftNote = card.createEl("p");
      draftNote.style.cssText =
        "font-size: 11px; color: var(--text-faint); margin: 0; line-height: 1.4;";
      draftNote.setText(
        "Publish this note to reveal public citations, readership metrics, and semantic connections across standard.garden.",
      );
      return;
    }

    const cachedStats = this.noteStatsCache.get(activeFile.path);
    if (!cachedStats && !this.isLoadingStats) {
      if (this._statsTimeout) clearTimeout(this._statsTimeout);
      this._statsTimeout = setTimeout(() => {
        this.loadNoteStats(activeFile);
      }, 500);
    }

    // Stats row
    const statsRow = card.createEl("div", { cls: "stnd-network-stats" });
    const viewsCount = cachedStats ? cachedStats.views : (this.isLoadingStats ? "..." : 0);
    const citationsCount = cachedStats?.citations?.length || 0;

    statsRow.createEl("span", {
      text: `👁️ ${viewsCount} ${viewsCount === 1 ? "view" : "views"} · 🔗 ${citationsCount} ${citationsCount === 1 ? "citation" : "citations"}`,
    });

    if (cachedStats?.updated_at) {
      const date = new Date(cachedStats.updated_at);
      statsRow.createEl("span", {
        text: date.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        cls: "stnd-panel-meta",
      });
    }

    // Citations list
    const citations = cachedStats?.citations || [];
    if (citations.length > 0) {
      card.createEl("div", {
        cls: "stnd-network-subheading",
        text: `Citations & Mentions (${citations.length})`,
      });

      const list = card.createEl("div");
      list.style.cssText = "display: flex; flex-direction: column; gap: 4px;";

      for (const cit of citations) {
        const item = list.createEl("div", { cls: "stnd-panel-citation-card" });
        item.style.cssText =
          "display: flex; align-items: center; justify-content: space-between; padding: 4px 8px; border-radius: var(--radius-s); background: var(--background-primary); cursor: pointer; border: 1px solid var(--background-modifier-border);";

        const info = item.createEl("div");
        info.style.cssText = "display: flex; flex-direction: column; min-width: 0;";

        const citTitle = info.createEl("span", {
          text: cit.title || cit.slug,
          cls: "stnd-panel-citation-title",
        });
        citTitle.style.cssText =
          "font-size: var(--font-ui-smaller); font-weight: var(--font-medium); color: var(--text-normal); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";

        const citAuthor = info.createEl("span", {
          text: `@${cit.username}`,
          cls: "stnd-panel-citation-author",
        });
        citAuthor.style.cssText = "font-size: 10px; color: var(--text-faint);";

        item.addEventListener("click", () => {
          const local =
            this.plugin.garden?.bySlug?.get(cit.slug) ||
            this.plugin.garden?.byTitleSlug?.get(cit.slug) ||
            this.plugin.garden?.byBasenameSlug?.get(cit.slug);
          if (local) {
            this.plugin.app.workspace.getLeaf(false).openFile(local);
          } else if (cit.url) {
            window.open(cit.url, "_blank");
          }
        });
      }
    }

    // Related notes list
    const related = cachedStats?.related || [];
    if (related.length > 0) {
      card.createEl("div", {
        cls: "stnd-network-subheading",
        text: `Related Notes (${related.length})`,
      });

      const list = card.createEl("div");
      list.style.cssText = "display: flex; flex-direction: column; gap: 4px;";

      for (const rel of related) {
        const item = list.createEl("div", { cls: "stnd-panel-citation-card" });
        item.style.cssText =
          "display: flex; align-items: center; justify-content: space-between; padding: 4px 8px; border-radius: var(--radius-s); background: var(--background-primary); cursor: pointer; border: 1px solid var(--background-modifier-border);";

        const info = item.createEl("div");
        info.style.cssText = "display: flex; flex-direction: column; min-width: 0;";

        const relTitle = info.createEl("span", {
          text: rel.title || rel.slug,
          cls: "stnd-panel-citation-title",
        });
        relTitle.style.cssText =
          "font-size: var(--font-ui-smaller); font-weight: var(--font-medium); color: var(--text-normal); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";

        if (rel.username) {
          const relAuthor = info.createEl("span", {
            text: `@${rel.username}`,
            cls: "stnd-panel-citation-author",
          });
          relAuthor.style.cssText = "font-size: 10px; color: var(--text-faint);";
        }

        item.addEventListener("click", () => {
          const local =
            this.plugin.garden?.bySlug?.get(rel.slug) ||
            this.plugin.garden?.byTitleSlug?.get(rel.slug) ||
            this.plugin.garden?.byBasenameSlug?.get(rel.slug);
          if (local) {
            this.plugin.app.workspace.getLeaf(false).openFile(local);
          } else if (rel.url) {
            window.open(rel.url, "_blank");
          }
        });
      }
    }
  },

  _renderRootsSection(container, activeFile) {
    if (!activeFile) return;

    let unlinkedCount = 0;
    if (this.linksData?.unlinked) {
      unlinkedCount = this.linksData.unlinked.length;
    }

    const { body } = this._createCollapsibleSection(container, "roots", "Roots", {
      badge: unlinkedCount > 0 ? `${unlinkedCount} unlinked` : null,
      onRefresh: () => this.refreshLinksData(),
    });

    // ── Quick Preferences (Ghost links & Compost footer toggles) ──
    const prefsCard = body.createEl("div", { cls: "stnd-panel-mycelium-prefs" });
    prefsCard.style.cssText =
      "display: flex; flex-direction: column; gap: 8px; margin: 0 0 var(--size-4-3) 0; padding: 10px 12px; background: var(--background-secondary); border-radius: var(--radius-m); border: 1px solid var(--background-modifier-border);";

    const prefsHeader = prefsCard.createEl("div");
    prefsHeader.style.cssText =
      "display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--background-modifier-border); padding-bottom: 4px; margin-bottom: 2px;";
    const prefsTitle = prefsHeader.createEl("span", {
      text: "Vault-Wide Preferences",
    });
    prefsTitle.style.cssText =
      "font-size: 10px; font-weight: var(--font-semibold); color: var(--text-faint); text-transform: uppercase; letter-spacing: 0.05em;";

    const makeToggleRow = (label, desc, isEnabled, onToggle) => {
      const row = prefsCard.createEl("div");
      row.style.cssText =
        "display: flex; align-items: center; justify-content: space-between; gap: 8px;";

      const textWrap = row.createEl("div");
      textWrap.style.cssText =
        "display: flex; flex-direction: column; min-width: 0;";
      const lbl = textWrap.createEl("span", { text: label });
      lbl.style.cssText =
        "font-size: var(--font-ui-smaller); font-weight: var(--font-medium); color: var(--text-normal);";
      const sub = textWrap.createEl("span", { text: desc });
      sub.style.cssText = "font-size: 11px; color: var(--text-faint);";

      const toggleBtn = row.createEl("div", {
        cls: "checkbox-container" + (isEnabled ? " is-enabled" : ""),
      });
      toggleBtn.style.cssText = "cursor: pointer; flex-shrink: 0;";

      toggleBtn.addEventListener("click", async () => {
        const next = !toggleBtn.hasClass("is-enabled");
        toggleBtn.toggleClass("is-enabled", next);
        await onToggle(next);
      });
    };

    if (!this.plugin.settings.mycelium) {
      this.plugin.settings.mycelium = {
        enableGhostLinks: false,
        enableLinkingCommand: true,
        enableCompostFooter: false,
      };
    }
    const mySettings = this.plugin.settings.mycelium;

    makeToggleRow(
      "Ghost links",
      "Underline mentions in editor (Alt+click or tap to link)",
      !!mySettings.enableGhostLinks,
      async (enabled) => {
        mySettings.enableGhostLinks = enabled;
        window.stndMyceliumSettings = mySettings;
        await this.plugin.saveSettings();
        if (window.stndMyceliumFeature) {
          window.stndMyceliumFeature.updateAllReadingGhostLinks();
        }
        if (typeof window.stndRefreshMycelium === "function") {
          window.stndRefreshMycelium(null, true);
        }
        new obsidian_1.Notice(
          enabled ? "Ghost links enabled in editor." : "Ghost links disabled.",
        );
      },
    );

    makeToggleRow(
      "Compost footer",
      "Show suggested note connections at bottom of reading view",
      !!mySettings.enableCompostFooter,
      async (enabled) => {
        mySettings.enableCompostFooter = enabled;
        window.stndMyceliumSettings = mySettings;
        await this.plugin.saveSettings();
        if (window.stndMyceliumFeature) {
          window.stndMyceliumFeature.updateAllCompostFooters();
        }
        if (typeof window.stndRefreshMycelium === "function") {
          window.stndRefreshMycelium(null, true);
        }
        new obsidian_1.Notice(
          enabled ? "Compost footer enabled." : "Compost footer hidden.",
        );
      },
    );

    if (this.isLoadingLinks) {
      const loadingEl = body.createEl("div", { cls: "stnd-audit-loading" });
      const spin = loadingEl.createEl("div", { cls: "stnd-audit-spinner" });
      obsidian_1.setIcon(spin, "stnd-garden-loading");
      loadingEl.createEl("p", { text: "Scanning roots & mentions...", cls: "stnd-audit-loading-text" });
      return;
    }

    if (!this.linksData) return;

    const { incoming, unlinked } = this.linksData;
    const blockedTag = "backlink-exclude";

    const linkedMentions = [];
    const excludedMentions = [];
    const processedPaths = new Set();

    for (const file of incoming) {
      if (processedPaths.has(file.path)) continue;
      processedPaths.add(file.path);

      const tags = this._getFileTags(file);
      if (tags.includes(blockedTag)) {
        excludedMentions.push(file);
      } else {
        linkedMentions.push(file);
      }
    }

    const unlinkedMentions = [];
    for (const item of unlinked) {
      if (processedPaths.has(item.file.path)) continue;
      processedPaths.add(item.file.path);

      const tags = this._getFileTags(item.file);
      if (tags.includes(blockedTag)) {
        excludedMentions.push(item.file);
      } else {
        unlinkedMentions.push(item);
      }
    }

    // Section 1 : Mentions non liées
    this._renderAuditSection(
      body,
      "Unlinked mentions",
      unlinkedMentions,
      "link-2",
      (el) => this._renderUnlinkedMentionsList(el, unlinkedMentions, activeFile, blockedTag),
      null,
      false,
    );

    // Section 2 : Mentions liées (Backlinks)
    this._renderAuditSection(
      body,
      "Linked mentions (Backlinks)",
      linkedMentions,
      "link",
      (el) => this._renderLinkedMentionsList(el, linkedMentions, blockedTag),
      null,
      false,
    );

    // Section 3 : Exclusions actives
    if (excludedMentions.length > 0) {
      this._renderAuditSection(
        body,
        "Active exclusions",
        excludedMentions,
        "eye-off",
        (el) => this._renderExcludedMentionsList(el, excludedMentions, blockedTag),
        null,
        false,
      );
    }
  },

  _renderMyceliumSection(container, activeFile) {
    if (!activeFile) return;

    const { body } = this._createCollapsibleSection(container, "mycelium", "Mycelium", {
      onRefresh: () => {
        this.noteStatsCache.delete(activeFile.path);
        this.loadNoteStats(activeFile);
        this.render();
      },
    });

    // 1. Hyphe's Inquiries Card
    this._renderHypheInquiries(body, activeFile);

    // 2. Network Echoes Card (Citations & Related)
    this._renderPublicResonances(body, activeFile);
  },

  _renderLinkedMentionsList(parent, items, blockedTag) {
    items.forEach((item) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card stnd-audit-card-row" });

      const titleWrap = card.createEl("div", { cls: "stnd-audit-card-title-wrap" });
      const noteLink = titleWrap.createEl("a", {
        cls: "stnd-audit-note-link",
        text: item.basename,
      });
      noteLink.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(item);
      });

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });

      const hideBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-secondary stnd-audit-btn-compact",
        attr: { title: "Hide" },
      });
      obsidian_1.setIcon(hideBtn.createEl("span", { cls: "btn-icon" }), "eye-off");

      hideBtn.addEventListener("click", async () => {
        await this._addTagToFile(item, blockedTag);
        new obsidian_1.Notice(`Hidden: ${item.basename}`);
        this.refreshLinksData();
      });
    });
  },

  _renderUnlinkedMentionsList(parent, items, activeFile, blockedTag) {
    items.forEach((item) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card stnd-audit-card-row" });

      const titleWrap = card.createEl("div", { cls: "stnd-audit-card-title-wrap" });
      const noteLink = titleWrap.createEl("a", {
        cls: "stnd-audit-note-link",
        text: item.file.basename,
      });
      noteLink.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(item.file);
      });

      if (item.term) {
        titleWrap.createEl("span", {
          cls: "stnd-panel-meta stnd-audit-card-term",
          text: `"${item.term}"`,
        });
      }

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });

      const linkBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-btn-compact",
        attr: { title: "Link" },
      });
      obsidian_1.setIcon(linkBtn.createEl("span", { cls: "btn-icon" }), "link");

      linkBtn.addEventListener("click", async () => {
        await createMentionLink(this.plugin.app, activeFile, item);
        this.refreshLinksData();
      });

      const hideBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-secondary stnd-audit-btn-compact",
        attr: { title: "Hide" },
      });
      obsidian_1.setIcon(hideBtn.createEl("span", { cls: "btn-icon" }), "eye-off");

      hideBtn.addEventListener("click", async () => {
        await this._addTagToFile(item.file, blockedTag);
        new obsidian_1.Notice(`Hidden: ${item.file.basename}`);
        this.refreshLinksData();
      });
    });
  },

  _renderExcludedMentionsList(parent, items, blockedTag) {
    items.forEach((item) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card stnd-audit-card-row" });

      const titleWrap = card.createEl("div", { cls: "stnd-audit-card-title-wrap" });
      const noteLink = titleWrap.createEl("a", {
        cls: "stnd-audit-note-link",
        text: item.basename,
      });
      noteLink.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(item);
      });

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });

      const restoreBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-btn-compact",
        attr: { title: "Restore" },
      });
      obsidian_1.setIcon(restoreBtn.createEl("span", { cls: "btn-icon" }), "undo");

      restoreBtn.addEventListener("click", async () => {
        await this._removeTagFromFile(item, blockedTag);
        new obsidian_1.Notice(`Restored: ${item.basename}`);
        this.refreshLinksData();
      });
    });
  },
};
