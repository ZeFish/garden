"use strict";

const obsidian_1 = require("obsidian");
const { StndConfirmModal } = require("../../garden/modals/confirm-modal");

module.exports = {
  async runScan() {
    this.isAuditing = true;
    this.render();
    try {
      this.auditData = await this.plugin.vaultAudit.performAudit();
    } catch (err) {
      console.error("[Garden] Audit failed:", err);
    } finally {
      this.isAuditing = false;
      this.render();
    }
  },

  _renderAuditTab(container) {
    const auditWrap = container.createEl("div", { cls: "stnd-audit-container" });

    // En-tête de l'audit (Statistiques et rafraîchissement)
    const headerRow = auditWrap.createEl("div", { cls: "stnd-audit-header-row" });
    headerRow.createEl("h3", { text: "Vault Audit", cls: "stnd-audit-title" });

    const refreshBtn = headerRow.createEl("button", {
      cls: "stnd-audit-refresh-btn" + (this.isAuditing ? " is-loading" : ""),
      title: "Refresh audit",
    });
    obsidian_1.setIcon(refreshBtn, "refresh-cw");
    refreshBtn.addEventListener("click", () => this.runScan());

    // Déclencher un scan automatique si pas de données et pas de chargement en cours
    if (!this.auditData && !this.isAuditing) {
      this.runScan();
      return;
    }

    if (this.isAuditing) {
      const loadingEl = auditWrap.createEl("div", { cls: "stnd-audit-loading" });
      const spin = loadingEl.createEl("div", { cls: "stnd-audit-spinner" });
      obsidian_1.setIcon(spin, "stnd-garden-loading");
      loadingEl.createEl("p", { text: "Scanning vault...", cls: "stnd-audit-loading-text" });
      return;
    }

    const { brokenEmbeds, brokenLinks, orphanedMedia } = this.auditData;

    // ── Cartes statistiques d'en-tête ──
    const statsRow = auditWrap.createEl("div", { cls: "stnd-audit-stats-row" });

    const embedStat = statsRow.createEl("div", { cls: "stnd-audit-stat-card type-embed" });
    embedStat.createEl("div", { text: String(brokenEmbeds.length), cls: "stnd-audit-stat-number" });
    embedStat.createEl("div", { text: "Broken Media", cls: "stnd-audit-stat-label" });

    const linkStat = statsRow.createEl("div", { cls: "stnd-audit-stat-card type-link" });
    linkStat.createEl("div", { text: String(brokenLinks.length), cls: "stnd-audit-stat-number" });
    linkStat.createEl("div", { text: "Broken Links", cls: "stnd-audit-stat-label" });

    const orphanStat = statsRow.createEl("div", { cls: "stnd-audit-stat-card type-orphan" });
    orphanStat.createEl("div", { text: String(orphanedMedia.length), cls: "stnd-audit-stat-number" });
    orphanStat.createEl("div", { text: "Orphaned Media", cls: "stnd-audit-stat-label" });

    // Calculer le nombre de fichiers avec double horodatage réparables
    let fixableCount = 0;
    const brokenMap = new Set(brokenEmbeds.map((i) => i.link.split("/").pop().toLowerCase()));
    for (const orphan of orphanedMedia) {
      const match = orphan.name.match(/^(\d{6}_\d{4}_)(.*)/);
      if (match && brokenMap.has(match[2].toLowerCase())) {
        fixableCount++;
      }
    }

    if (fixableCount > 0) {
      const banner = auditWrap.createEl("div", { cls: "stnd-audit-banner stnd-audit-banner-warning" });

      const bannerIcon = banner.createEl("span", { cls: "stnd-audit-banner-icon" });
      obsidian_1.setIcon(bannerIcon, "alert-triangle");

      const bannerText = banner.createEl("div", { cls: "stnd-audit-banner-text" });
      bannerText.createEl("strong", { text: "Double Timestamps Detected" });
      bannerText.createEl("span", {
        text: `${fixableCount} orphaned images match broken links due to double timestamping.`,
      });

      const fixBtn = banner.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-banner-btn",
        text: "Auto Repair",
      });
      fixBtn.addEventListener("click", async () => {
        fixBtn.disabled = true;
        fixBtn.textContent = "Repairing...";
        const count = await this.plugin.vaultAudit.fixDoubleTimestamps();
        new obsidian_1.Notice(`${count} images successfully repaired!`);
        this.runScan();
      });
    }

    // Section 1 : Images et médias brisés
    this._renderAuditSection(
      auditWrap,
      "Broken Images & Media",
      brokenEmbeds,
      "image",
      (el) => this._renderBrokenEmbeds(el, brokenEmbeds),
      null,
      false
    );

    // Section 2 : Liens internes brisés
    this._renderAuditSection(
      auditWrap,
      "Broken Internal Links",
      brokenLinks,
      "link",
      (el) => this._renderBrokenLinks(el, brokenLinks),
      null,
      false
    );

    // Section 3 : Médias orphelins
    this._renderAuditSection(
      auditWrap,
      "Orphaned Media",
      orphanedMedia,
      "folder",
      (el) => this._renderOrphanedMedia(el, orphanedMedia),
      orphanedMedia.length > 0
        ? () => {
            new StndConfirmModal(
              this.plugin.app,
              `Delete permanently the ${orphanedMedia.length} orphaned media files?\n\nThis action is irreversible.`,
              "Delete all",
              async () => {
                let successCount = 0;
                for (const file of orphanedMedia) {
                  if (await this.plugin.vaultAudit.deleteOrphan(file)) {
                    successCount++;
                  }
                }
                new obsidian_1.Notice(`${successCount} files deleted.`);
                this.runScan();
              },
              () => {}
            ).open();
          }
        : null,
      orphanedMedia.length <= 50
    );
  },

  _renderAuditSection(parent, title, items, iconName, renderContentFn, bulkActionFn = null, autoOpen = false) {
    const details = parent.createEl("details", {
      cls: "stnd-panel-group stnd-audit-section",
    });
    if (items.length > 0 && autoOpen) details.setAttribute("open", "");

    const summary = details.createEl("summary");
    const titleContainer = summary.createEl("div", { cls: "stnd-audit-section-title-wrap" });

    const iconSpan = titleContainer.createEl("span", { cls: "stnd-audit-section-icon" });
    obsidian_1.setIcon(iconSpan, iconName);

    titleContainer.createEl("span", { text: `${title} (${items.length})` });

    if (bulkActionFn) {
      const bulkBtn = summary.createEl("button", {
        cls: "stnd-audit-bulk-btn",
        text: "Clean",
      });
      bulkBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        bulkActionFn();
      });
    }

    const contentDiv = details.createEl("div", { cls: "stnd-audit-section-content" });

    if (items.length === 0) {
      const okDiv = contentDiv.createEl("div", { cls: "stnd-audit-empty-success" });
      const checkIcon = okDiv.createEl("span", { cls: "stnd-audit-check-icon" });
      obsidian_1.setIcon(checkIcon, "check");
      okDiv.createEl("span", { text: "Everything is in order" });
    } else {
      renderContentFn(contentDiv);
    }
  },

  _renderBrokenEmbeds(parent, items) {
    if (items.length > 50) {
      const banner = parent.createEl("div", { cls: "stnd-audit-banner stnd-audit-banner-warning" });
      banner.style.margin = "0 0 var(--size-4-3) 0";

      const bannerText = banner.createEl("div", { cls: "stnd-audit-banner-text" });
      bannerText.createEl("strong", { text: "Render Hidden for Safety" });
      bannerText.createEl("span", {
        text: `Displaying the ${items.length} broken media cards is disabled to prevent slowing down Obsidian.`,
      });

      const showBtn = banner.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-banner-btn",
        text: "Show anyway",
      });
      showBtn.style.background = "var(--interactive-accent)";
      showBtn.style.color = "var(--text-on-accent)";

      showBtn.addEventListener("click", () => {
        banner.remove();
        this._renderBrokenEmbedsList(parent, items);
      });
    } else {
      this._renderBrokenEmbedsList(parent, items);
    }
  },

  _renderBrokenEmbedsList(parent, items) {
    items.forEach((item) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card" });

      const sourceRow = card.createEl("div", { cls: "stnd-audit-card-source-row" });
      const noteLink = sourceRow.createEl("a", {
        cls: "stnd-audit-note-link",
        text: item.file.basename,
      });
      noteLink.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(item.file, {
          eState: { line: item.line ?? 0 },
        });
      });

      sourceRow.createEl("span", {
        cls: "stnd-audit-badge-type",
        text: item.isMedia ? "media" : "note",
      });

      card.createEl("div", {
        cls: "stnd-audit-card-broken-target",
        text: `↳ Missing target: ${item.link}`,
      });

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });

      const searchBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-secondary stnd-audit-btn-compact",
        text: "Search",
      });
      obsidian_1.setIcon(searchBtn.createEl("span", { cls: "btn-icon" }), "search");

      const itemKey = `${item.file.path}::${item.link}`;

      searchBtn.addEventListener("click", async () => {
        if (this.searchingCandidates[itemKey]) {
          delete this.searchingCandidates[itemKey];
          this.render();
          return;
        }
        const candidates = await this.plugin.vaultAudit.findCandidates(item.link);
        this.searchingCandidates[itemKey] = candidates;
        this.render();
      });

      const removeBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-danger stnd-audit-btn-compact",
        text: "Delete",
      });
      obsidian_1.setIcon(removeBtn.createEl("span", { cls: "btn-icon" }), "trash");

      removeBtn.addEventListener("click", async () => {
        const ok = await this.plugin.vaultAudit.removeBrokenReference(item);
        if (ok) {
          new obsidian_1.Notice("Broken reference deleted.");
          this.runScan();
        }
      });

      if (this.searchingCandidates[itemKey]) {
        const candidates = this.searchingCandidates[itemKey];
        const candidatesWrap = card.createEl("div", { cls: "stnd-audit-candidates-wrap" });

        if (candidates.length === 0) {
          candidatesWrap.createEl("div", {
            text: "No file with this name was found.",
            cls: "stnd-audit-candidates-empty",
          });
        } else {
          candidatesWrap.createEl("div", {
            text: "Files found (click to link):",
            cls: "stnd-audit-candidates-title",
          });
          candidates.forEach((cand) => {
            const candBtn = candidatesWrap.createEl("button", {
              cls: "stnd-audit-candidate-btn",
              text: cand.path,
            });
            candBtn.addEventListener("click", async () => {
              const success = await this.plugin.vaultAudit.resolveBrokenEmbed(item, cand.path);
              if (success) {
                new obsidian_1.Notice("Link successfully repaired!");
                delete this.searchingCandidates[itemKey];
                this.runScan();
              }
            });
          });
        }
      }
    });
  },

  _renderBrokenLinks(parent, items) {
    if (items.length > 50) {
      const banner = parent.createEl("div", { cls: "stnd-audit-banner stnd-audit-banner-warning" });
      banner.style.margin = "0 0 var(--size-4-3) 0";

      const bannerText = banner.createEl("div", { cls: "stnd-audit-banner-text" });
      bannerText.createEl("strong", { text: "Rendering hidden for safety" });
      bannerText.createEl("span", {
        text: `Showing the ${items.length} broken-link cards is turned off to keep Obsidian fast. These links usually point to notes you plan to write.`,
      });

      const showBtn = banner.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-banner-btn",
        text: "Show anyway",
      });
      showBtn.style.background = "var(--interactive-accent)";
      showBtn.style.color = "var(--text-on-accent)";

      showBtn.addEventListener("click", () => {
        banner.remove();
        this._renderBrokenLinksList(parent, items);
      });
    } else {
      this._renderBrokenLinksList(parent, items);
    }
  },

  _renderBrokenLinksList(parent, items) {
    items.forEach((item) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card" });

      const sourceRow = card.createEl("div", { cls: "stnd-audit-card-source-row" });
      const noteLink = sourceRow.createEl("a", {
        cls: "stnd-audit-note-link",
        text: item.file.basename,
      });
      noteLink.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(item.file, {
          eState: { line: item.line ?? 0 },
        });
      });

      card.createEl("div", {
        cls: "stnd-audit-card-broken-target",
        text: `↳ Broken link: [[${item.link}]]`,
      });

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });

      const createBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-btn-compact",
        text: "Create Note",
      });
      obsidian_1.setIcon(createBtn.createEl("span", { cls: "btn-icon" }), "plus");

      createBtn.addEventListener("click", async () => {
        const success = await this.plugin.vaultAudit.createMissingNote(item);
        if (success) {
          new obsidian_1.Notice(`Note "${item.link}" created.`);
          this.runScan();
        }
      });

      const unlinkBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-secondary stnd-audit-btn-compact",
        text: "Remove Link",
      });
      obsidian_1.setIcon(unlinkBtn.createEl("span", { cls: "btn-icon" }), "link-2");

      unlinkBtn.addEventListener("click", async () => {
        const success = await this.plugin.vaultAudit.removeBrokenLink(item);
        if (success) {
          new obsidian_1.Notice("Link converted to plain text.");
          this.runScan();
        }
      });
    });
  },

  _renderOrphanedMedia(parent, items) {
    if (items.length > 50) {
      const banner = parent.createEl("div", { cls: "stnd-audit-banner stnd-audit-banner-warning" });
      banner.style.margin = "0 0 var(--size-4-3) 0";

      const bannerText = banner.createEl("div", { cls: "stnd-audit-banner-text" });
      bannerText.createEl("strong", { text: "Render Hidden for Safety" });
      bannerText.createEl("span", {
        text: `Displaying the ${items.length} orphaned media cards is disabled to prevent slowing down Obsidian.`,
      });

      const showBtn = banner.createEl("button", {
        cls: "stnd-panel-btn stnd-audit-banner-btn",
        text: "Show anyway",
      });
      showBtn.style.background = "var(--interactive-accent)";
      showBtn.style.color = "var(--text-on-accent)";

      showBtn.addEventListener("click", () => {
        banner.remove();
        this._renderOrphanedMediaList(parent, items);
      });
    } else {
      this._renderOrphanedMediaList(parent, items);
    }
  },

  _renderOrphanedMediaList(parent, items) {
    items.forEach((file) => {
      const card = parent.createEl("div", { cls: "stnd-audit-card stnd-audit-card-orphan" });

      const isImg = /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(file.name);
      if (isImg) {
        const thumbWrap = card.createEl("div", { cls: "stnd-audit-orphan-thumb-wrap" });
        const resourcePath = this.app.vault.getResourcePath(file);
        const img = thumbWrap.createEl("img", { cls: "stnd-audit-orphan-thumb" });
        img.src = resourcePath;
      }

      const infoCol = card.createEl("div", { cls: "stnd-audit-orphan-info" });
      infoCol.createEl("div", { text: file.name, cls: "stnd-audit-orphan-name" });

      const sizeKB = Math.round(file.stat.size / 102.4) / 10;
      const sizeStr = sizeKB > 1000
        ? `${Math.round(sizeKB / 102.4) / 10} MB`
        : `${sizeKB} KB`;

      infoCol.createEl("div", {
        text: `${file.path} (${sizeStr})`,
        cls: "stnd-audit-orphan-path",
      });

      const actionsRow = card.createEl("div", { cls: "stnd-audit-card-actions" });
      actionsRow.style.marginTop = "var(--size-4-2)";

      const openBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-secondary stnd-audit-btn-compact",
        text: "Open",
      });
      obsidian_1.setIcon(openBtn.createEl("span", { cls: "btn-icon" }), "file-text");

      openBtn.addEventListener("click", () => {
        this.app.workspace.getLeaf().openFile(file);
      });

      const deleteBtn = actionsRow.createEl("button", {
        cls: "stnd-panel-btn stnd-panel-btn-danger stnd-audit-btn-compact",
        text: "Delete",
      });
      obsidian_1.setIcon(deleteBtn.createEl("span", { cls: "btn-icon" }), "trash");

      deleteBtn.addEventListener("click", () => {
        new StndConfirmModal(
          this.plugin.app,
          `Delete permanently the media file "${file.name}"?`,
          "Delete",
          async () => {
            const success = await this.plugin.vaultAudit.deleteOrphan(file);
            if (success) {
              new obsidian_1.Notice("Media deleted.");
              this.runScan();
            }
          },
          () => {}
        ).open();
      });
    });
  },
};
