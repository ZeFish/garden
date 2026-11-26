"use strict";

const obsidian_1 = require("obsidian");
const {
  KNOWN_TOKENS,
  isPublishIntent,
} = require("../../constants");
const { StndConfirmModal } = require("../garden/modals/confirm-modal");
const { StndShareModal } = require("../garden/modals/share-modal");
const { openDoc } = require("../../utils/docs.js");
const { DOCS_URLS } = require("../../constants.js");
const { getNoteFrontmatter } = require("../../utils/frontmatter");
const designMethods = require("./sections/design");
const auditMethods = require("./sections/audit");
const myceliumMethods = require("./sections/mycelium");

// ─── Side Panel View ──────────────────────────────────────────────────────────

const STND_PANEL_VIEW = "stnd-garden-panel";

class StandardGardenView extends obsidian_1.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this._onFileChange = null;
    this._onMetaChange = null;
    this._debounceTimers = {};
    this._lastRenderedFile = null;
    this.activeTab = "note"; // "note", "links" ou "audit"
    this.auditData = null;
    this.isAuditing = false;
    this.searchingCandidates = {};
    this.linksData = null;
    this.isLoadingLinks = false;
    this.noteStatsCache = plugin?.garden?.noteStatsCache || new Map();
    this.isLoadingStats = false;
    this.inquiryCache = new Map();
    this._collapsedSections = new Set(["roots", "mycelium", "design"]);
  }

  async triggerHypheInquiry(file) {
    if (!file) return;
    const existing = this.inquiryCache.get(file.path) || {};
    this.inquiryCache.set(file.path, { ...existing, isLoading: true, error: null });
    this.render();

    try {
      const content = await this.plugin.app.vault.read(file);
      const questions = await this.plugin.garden.askHypheInquiry(file, content);
      this.inquiryCache.set(file.path, {
        questions: questions || [],
        isLoading: false,
        error: null,
      });
    } catch (err) {
      this.inquiryCache.set(file.path, {
        questions: [],
        isLoading: false,
        error: err.message || "Failed to generate inquiry",
      });
    } finally {
      this.render();
    }
  }

  async appendInquiryToNote(file, question) {
    if (!file || !question) return;
    try {
      await this.plugin.app.vault.process(file, (content) => {
        const callout = `\n\n> [!quote] 🦉 Hyphe's Inquiry\n> ${question}\n\n`;
        return content.trimEnd() + callout;
      });
      new obsidian_1.Notice("Inquiry added to note.");
    } catch (err) {
      new obsidian_1.Notice(`Error adding inquiry: ${err.message}`);
    }
  }

  async loadNoteStats(file) {
    if (!file || this.isLoadingStats) return;
    this.isLoadingStats = true;
    try {
      const stats = await this.plugin.garden.getNoteStats(file);
      if (stats) {
        if (this.plugin.garden?.noteStatsCache) {
          this.plugin.garden.noteStatsCache.set(file.path, stats);
        }
        this.noteStatsCache.set(file.path, stats);
      }
    } catch (e) {
      console.error("[Standard] Error loading note stats:", e);
    } finally {
      this.isLoadingStats = false;
      this.render();
      if (this.plugin.publishStatus) {
        this.plugin.publishStatus.refreshForFile(file);
      }
    }
  }

  getViewType() {
    return STND_PANEL_VIEW;
  }
  getDisplayText() {
    return "Garden";
  }
  getIcon() {
    return "stnd-garden";
  }

  async onOpen() {
    this._onFileChange = () => {
      const active = this.plugin.app.workspace.getActiveFile();
      if (active && this._lastRenderedFile && active.path === this._lastRenderedFile.path) {
        return;
      }
      this.render();
    };
    this._onMetaChange = (file) => {
      if (this._writing) return;
      const active = this.plugin.app.workspace.getActiveFile();
      if (active && file && (file === active || (file.path && active.path && file.path === active.path))) {
        // Debounce render so typing pauses before rebuilding the panel DOM
        clearTimeout(this._panelRenderTimer);
        this._panelRenderTimer = setTimeout(() => {
          this.render();
        }, 400);
        clearTimeout(this._linksResetTimer);
        this._linksResetTimer = setTimeout(() => {
          this.linksData = null;
          this.render();
        }, 3000);
      }
    };
    this.plugin.app.workspace.on("file-open", this._onFileChange);
    this.plugin.app.workspace.on("active-leaf-change", this._onFileChange);
    this.plugin.app.metadataCache.on("changed", this._onMetaChange);
    this.plugin.app.metadataCache.on("resolve", this._onMetaChange);
    this.render();
  }

  async onClose() {
    if (this._onFileChange) {
      this.plugin.app.workspace.off("file-open", this._onFileChange);
      this.plugin.app.workspace.off("active-leaf-change", this._onFileChange);
    }
    if (this._onMetaChange) {
      this.plugin.app.metadataCache.off("changed", this._onMetaChange);
      this.plugin.app.metadataCache.off("resolve", this._onMetaChange);
    }
    for (const t of Object.values(this._debounceTimers)) clearTimeout(t);
    clearTimeout(this._panelRenderTimer);
    clearTimeout(this._linksResetTimer);
    if (this._linksDataTimeout) clearTimeout(this._linksDataTimeout);
    if (this._statsTimeout) clearTimeout(this._statsTimeout);
  }

  // ── Frontmatter write helper ────────────────────────────────────────────

  _setFrontmatter(file, key, value) {
    clearTimeout(this._debounceTimers[key]);
    this._debounceTimers[key] = setTimeout(() => {
      this._writing = true;
      this.plugin.app.fileManager
        .processFrontMatter(file, (fm) => {
          if (value === "" || value === null || value === undefined) {
            delete fm[key];
          } else {
            fm[key] = value;
          }
        })
        .finally(() => {
          setTimeout(() => {
            this._writing = false;
          }, 300);
        });
    }, 400);
  }

  // ── Top Status Indicator ────────────────────────────────────────────────

  updateTopIndicator(triggerAnimation = false) {
    if (!this.topIndicatorEl) return;
    const indicatorStyle = this.plugin?.settings?.publishIndicatorStyle || "garden";
    if (indicatorStyle === "hidden") {
      this.topIndicatorEl.style.display = "none";
      return;
    }
    this.topIndicatorEl.style.display = "";

    const file = this.plugin.app.workspace.getActiveFile();
    let key = "unpublished";
    let stateLabel = "Unpublished";
    if (file && this.plugin.publishStatus) {
      const fm = getNoteFrontmatter(this.plugin.app, file);
      const info = this.plugin.publishStatus.getStateInfo(fm, file.path, file);
      key = info.key === "disconnected" ? "unpublished" : info.key;
      if (key === "synced" && (info.visibility === "private" || info.visibility === "unlisted")) {
        key = info.visibility;
      }
      stateLabel = info.state?.label || key;
    }

    const indEl = this.topIndicatorEl.querySelector(".stnd-panel-top-indicator") || this.topIndicatorEl;
    indEl.className = `stnd-panel-top-indicator stnd-style-${indicatorStyle} stnd-state-${key}`;
    this.topIndicatorEl.setAttribute("title", `Garden: ${stateLabel}`);

    if (triggerAnimation && indicatorStyle === "garden" && !obsidian_1.Platform.isMobile) {
      indEl.classList.remove("stnd-growing");
      void indEl.offsetWidth; // Force reflow
      indEl.classList.add("stnd-growing");
    }
  }

  _createCollapsibleSection(container, key, title, options = {}) {
    const details = container.createEl("details", {
      cls: `stnd-panel-group stnd-panel-${key}-group`,
    });
    if (!this._collapsedSections) {
      this._collapsedSections = new Set(["roots", "mycelium", "design"]);
    }
    const isCollapsed = this._collapsedSections.has(key);
    if (!isCollapsed) {
      details.setAttribute("open", "");
    }
    details.addEventListener("toggle", () => {
      if (details.open) {
        this._collapsedSections.delete(key);
      } else {
        this._collapsedSections.add(key);
      }
    });

    const summary = details.createEl("summary", { cls: "stnd-panel-group-summary" });
    const summaryLeft = summary.createEl("div", { cls: "stnd-panel-group-summary-left" });
    summaryLeft.createSpan({ text: title, cls: "stnd-panel-group-title" });

    if (options.badge != null && options.badge !== "") {
      summaryLeft.createSpan({ text: String(options.badge), cls: "stnd-panel-group-badge" });
    }

    if (options.onRefresh) {
      const refreshBtn = summary.createEl("button", {
        cls: "stnd-panel-header-btn",
        attr: {
          "aria-label": `Refresh ${title.toLowerCase()}`,
          title: `Refresh ${title.toLowerCase()}`,
        },
      });
      refreshBtn.style.padding = "2px";
      obsidian_1.setIcon(refreshBtn, "refresh-cw");
      refreshBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        options.onRefresh();
      });
    }

    const body = details.createEl("div", { cls: "stnd-panel-group-body" });
    return { details, summary, body };
  }

  // ── Render ──────────────────────────────────────────────────────────────

  render() {
    if (!this.containerEl?.children?.[1]) return;
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass("stnd-panel");
    container.style.overflowY = "auto";
    container.style.touchAction = "pan-y";
    container.style.webkitOverflowScrolling = "touch";

    // Top status indicator bar (reflects active note state with gradient / subtle line)
    const indicatorStyle = this.plugin?.settings?.publishIndicatorStyle || "garden";
    if (indicatorStyle !== "hidden") {
      const topBar = container.createEl("div", { cls: "stnd-panel-top-bar" });
      topBar.createEl("div", { cls: "stnd-panel-top-indicator" });
      this.topIndicatorEl = topBar;
      this.updateTopIndicator(false);
    } else {
      this.topIndicatorEl = null;
    }

    // Global header: left = product name, right = connected username (if any) + sync all button
    const headerEl = container.createEl("div", {
      cls: "stnd-panel-global-header",
    });
    headerEl.createEl("div", {
      cls: "stnd-panel-global-title",
      text: "Garden",
    });

    const headerRight = headerEl.createEl("div", {
      cls: "stnd-panel-global-header-right",
    });

    if (this.plugin?.settings?.apiKey) {
      const syncBtn = headerRight.createEl("button", {
        cls: "stnd-panel-header-btn",
        attr: {
          "aria-label": "Sync all published notes with Garden",
          title: "Sync all published notes with Garden",
        },
      });
      obsidian_1.setIcon(syncBtn, "folder-sync");
      syncBtn.addEventListener("click", async () => {
        if (this.plugin.garden) {
          await this.plugin.garden.syncAllPublished();
          this.render();
        }
      });

      // Online notes with no file in this vault: no note to badge, so a
      // vault-level chip. Click to download them.
      const garden = this.plugin.garden;
      garden?.refreshRemoteOnly(); // throttled, non-blocking
      const toDownload = garden?.remoteOnly?.length || 0;
      if (toDownload > 0) {
        const dlBtn = headerRight.createEl("button", {
          cls: "stnd-panel-header-btn stnd-panel-download-chip",
          text: `↓ ${toDownload}`,
          attr: {
            "aria-label": `${toDownload} online note(s) not in this vault — click to download`,
            title: `${toDownload} online note(s) not in this vault — click to download`,
          },
        });
        dlBtn.style.color = "var(--stnd-status-outdated)";
        dlBtn.addEventListener("click", async () => {
          // One click is enough: grey the chip out so nobody clicks again
          // while the files are being written.
          if (dlBtn.disabled) return;
          dlBtn.disabled = true;
          dlBtn.setText("↓ …");
          dlBtn.addClass("is-busy");
          try {
            await garden.downloadNewOnlineNotes();
          } finally {
            this.render();
          }
        });
        if (garden?.isDownloading) {
          dlBtn.disabled = true;
          dlBtn.setText("↓ …");
          dlBtn.addClass("is-busy");
        }
      }
    }

    const username = this.plugin?.settings?.apiUsername || "";
    const userEl = headerRight.createEl("div", {
      cls: "stnd-panel-global-username",
      text: username ? `@${username}` : "",
    });

    if (username) {
      userEl.style.cursor = "pointer";
      userEl.title = `View @${username} on Standard Garden`;
      userEl.addEventListener("click", () => {
        window.open(`https://standard.garden/@${username}`, "_blank");
      });
      // Simple hover effect
      userEl.addEventListener("mouseenter", () => {
        userEl.style.color = "var(--text-normal)";
      });
      userEl.addEventListener("mouseleave", () => {
        userEl.style.color = "var(--text-faint)";
      });
    }

    // Not connected: nothing else in the panel can work yet, so show only the
    // way in. One button — no keys, no settings to dig through.
    if (!this.plugin?.settings?.apiKey) {
      this._renderConnectCard(container);
      return;
    }

    // Garden (note) and Mycelium now render together as a single view — no
    // tab bar needed. Audit is disabled here for now (candidate for moving
    // into the chisel plugin later); _renderAuditTab is kept intact below,
    // just unreached, so re-enabling it is a one-line uncomment.
    //
    // const tabsEl = container.createEl("div", { cls: "stnd-panel-tabs" });
    // const auditTabBtn = tabsEl.createEl("button", {
    //   cls: "stnd-panel-tab" + (this.activeTab === "audit" ? " is-active" : ""),
    //   text: "Audit",
    // });
    // auditTabBtn.addEventListener("click", () => {
    //   this.activeTab = "audit";
    //   this.render();
    // });

    const file = this.plugin.app.workspace.getActiveFile();

    if (!file) {
      const empty = container.createEl("div", { cls: "stnd-panel-empty" });
      empty.createEl("p", { text: "No active note.", cls: "stnd-panel-muted" });
      return;
    }

    this._lastRenderedFile = file;
    const fm = getNoteFrontmatter(this.plugin.app, file);

    // ── 1. Garden Note Card (Always visible) ──
    this._renderFileInfo(container, file, fm);
    this._renderGardenSettings(container, file, fm);

    // ── 2. Roots: Local Vault Connections (Collapsible) ──
    if ((!this.linksData || this.linksData.file !== file) && !this.isLoadingLinks) {
      if (this._linksDataTimeout) clearTimeout(this._linksDataTimeout);
      this._linksDataTimeout = setTimeout(() => {
        this.refreshLinksData();
      }, 400);
    }
    this._renderRootsSection(container, file);

    // ── 3. Mycelium: Hyphe Inquiries & Network Echoes (Collapsible) ──
    this._renderMyceliumSection(container, file);

    // ── 4. Design: Hyphe AI Styling & Design Tokens (Collapsible) ──
    this._renderDesignSection(container, file, fm);
  }

  _renderConnectCard(container) {
    const card = container.createEl("div", { cls: "stnd-panel-connect" });
    const icon = card.createEl("div", { cls: "stnd-panel-connect-icon" });
    obsidian_1.setIcon(icon, "stnd-garden");
    // No heading: the button below already says "Connect to Garden".
    card.createEl("p", {
      text: "Publish your notes to your own garden on standard.garden, straight from Obsidian.",
      cls: "stnd-panel-connect-text",
    });
    const btn = card.createEl("button", { text: "Connect to Garden", cls: "mod-cta stnd-panel-connect-btn" });
    btn.addEventListener("click", () => this.plugin.garden?.startConnect());
    card.createEl("p", {
      text: "A page opens in your browser. Sign in, press Authorize, and you come right back here.",
      cls: "stnd-panel-connect-hint",
    });
    const code = card.createEl("a", { text: "Got a connection code? Paste it", cls: "stnd-panel-connect-guide" });
    code.addEventListener("click", (e) => {
      e.preventDefault();
      this.plugin.garden?.promptConnectCode();
    });
    const guide = card.createEl("a", { text: "New to Garden? Read the guide", cls: "stnd-panel-connect-guide" });
    guide.addEventListener("click", (e) => {
      e.preventDefault();
      openDoc(this.plugin.app, DOCS_URLS.plugin);
    });
  }

  _showNoteActionMenu(file, fm, evt, opts = {}) {
    const {
      isConfirmedOnline,
      isDesynced,
      isOutdated,
      isModifiedLocally,
      remoteContent,
    } = opts;

    const garden = this.plugin.garden;
    const menu = new obsidian_1.Menu();

    const doPublish = async () => {
      if (!garden || !garden.checkApiKeyAndShowModal()) return;
      const ok = await garden.publishWithCheck(file);
      if (ok === true) {
        new obsidian_1.Notice(`Standard: "${file.basename}" published.`);
        if (this.plugin.settings.openAfterPublish) garden.viewLiveVersion(file);
        this.render();
      } else if (ok === false) {
        new obsidian_1.Notice(garden.failureMessage("publish", file), 8000);
        this.render();
      }
    };

    const doPull = async () => {
      let content = remoteContent;
      if (!content && garden) {
        const res = await garden.checkNoteStatus(file);
        content = res?.remoteContent;
      }
      if (content) {
        await this.plugin.app.vault.modify(file, content);
        new obsidian_1.Notice("Standard: Local file updated with remote version.");
        this.plugin.publishStatus?.noteStatuses?.set(file.path, {
          status: "synced",
          timestamp: Date.now(),
        });
        this.plugin.publishStatus?.refreshAll();
        this.render();
      } else {
        new obsidian_1.Notice("Standard: Remote content not found.");
      }
    };

    if (isConfirmedOnline && !isDesynced) {
      if (isOutdated) {
        menu.addItem((i) =>
          i
            .setTitle("Pull remote changes")
            .setIcon("arrow-down-circle")
            .onClick(() => doPull())
        );
      }
      menu.addItem((i) =>
        i
          .setTitle(isModifiedLocally ? "Publish local changes" : "Force re-publish")
          .setIcon("refresh-cw")
          .onClick(() => doPublish())
      );
      menu.addSeparator();
      menu.addItem((i) =>
        i
          .setTitle("Remove from Garden (unpublish)")
          .setIcon("trash-2")
          .setWarning(true)
          .onClick(async () => {
            const ok = await garden.deleteOnlineVersion(file);
            if (ok === true) {
              new obsidian_1.Notice(`Standard: "${file.basename}" removed from Garden.`);
              this.render();
            } else if (ok === false) {
              new obsidian_1.Notice(`Standard: Failed to remove "${file.basename}".`);
              this.render();
            }
          })
      );
      menu.addSeparator();
    }

    menu.addItem((i) =>
      i
        .setTitle("Status & colors guide")
        .setIcon("info")
        .onClick(() => openDoc(this.plugin.app, DOCS_URLS.status))
    );

    if (evt && evt.clientX != null && evt.clientY != null && evt.clientX > 0 && evt.clientY > 0) {
      menu.showAtMouseEvent(evt);
    } else {
      const target = evt?.target?.closest ? (evt.target.closest("button") || evt.target.closest(".stnd-panel-badge")) : evt?.target;
      const rect = target?.getBoundingClientRect?.();
      if (rect) {
        menu.showAtPosition({ x: Math.round(rect.left), y: Math.round(rect.bottom + 4) });
      } else {
        menu.showAtMouseEvent(evt);
      }
    }
  }

  // ── File Info Section ─────────────────────────────────────────────────

  _renderFileInfo(container, file, fm) {
    const card = container.createEl("div", { cls: "stnd-panel-card stnd-panel-note-card" });

    if (!this.plugin.settings.apiKey) {
      const statusRow = card.createEl("div", { cls: "stnd-panel-status-row" });
      const notice = statusRow.createEl("span", {
        text: "Connect your account to plant seeds.",
        cls: "stnd-panel-meta",
      });
      notice.style.fontStyle = "italic";
      return;
    }

    if (file && this.plugin.publishStatus) {
      this.plugin.publishStatus.triggerStatusCheck(file);
    }

    // Publish status + actions
    const isPublished = isPublishIntent(fm);
    const isConfirmedOnline =
      !!fm["garden-url"] ||
      !!fm.url_public ||
      fm.published === true ||
      fm.published === "true";
    const isDesynced = !isPublished && isConfirmedOnline;

    const statusInfo = this.plugin?.publishStatus?.noteStatuses?.get(file.path);
    const isOutdated = statusInfo?.status === "outdated";
    const remoteContent = statusInfo?.remoteContent;

    const cachedStats = this.noteStatsCache.get(file.path);
    if (isConfirmedOnline && !cachedStats && !this.isLoadingStats) {
      this.loadNoteStats(file);
    }

    const remoteTime = cachedStats?.updated_at
      ? new Date(cachedStats.updated_at).getTime()
      : 0;
    const localTime = file.stat?.mtime || 0;
    const isModifiedLocally =
      (remoteTime > 0 && localTime > remoteTime + 3000) ||
      statusInfo?.status === "changed";

    // ── Row 1: Status Badge (+ inline views) on left, Visibility + More on right ──
    const statusRow = card.createEl("div", { cls: "stnd-panel-status-row" });
    const statusLeft = statusRow.createEl("div", { cls: "stnd-panel-status-left" });

    let badge;
    if (isDesynced) {
      badge = statusLeft.createEl("span", {
        text: "Still online",
        cls: "stnd-panel-badge stnd-panel-badge-desynced",
      });
      badge.title = "Unpublished in frontmatter, but still live on standard.garden";
    } else if (isConfirmedOnline) {
      if (isOutdated) {
        badge = statusLeft.createEl("span", {
          text: "Outdated",
          cls: "stnd-panel-badge stnd-panel-badge-outdated",
        });
        badge.title = "Newer version available on standard.garden";
      } else if (isModifiedLocally) {
        badge = statusLeft.createEl("span", {
          text: "Modified",
          cls: "stnd-panel-badge stnd-panel-badge-modified",
        });
        badge.title = "Local edits not yet synced to Garden";
      } else {
        badge = statusLeft.createEl("span", {
          text: "Synced",
          cls: "stnd-panel-badge stnd-panel-badge-online",
        });
        badge.title = "Up to date with Garden";
      }
    } else if (isPublished) {
      badge = statusLeft.createEl("span", {
        text: "Queued",
        cls: "stnd-panel-badge stnd-panel-badge-pending",
      });
      badge.title = "Marked for publication — ready to publish";
    } else {
      badge = statusLeft.createEl("span", {
        text: "Local",
        cls: "stnd-panel-badge stnd-panel-badge-local",
      });
      badge.title = "Local draft — only in your vault";
    }

    // Inline view count when available (no "... views" placeholder)
    if (isConfirmedOnline && cachedStats && typeof cachedStats.views === "number") {
      const viewsPill = statusLeft.createEl("span", {
        cls: "stnd-panel-inline-views",
        text: `${cachedStats.views} ${cachedStats.views === 1 ? "view" : "views"}`,
      });
      if (cachedStats.updated_at) {
        const formatted = new Date(cachedStats.updated_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        viewsPill.title = `Last updated online: ${formatted}`;
      }
    }

    const statusRight = statusRow.createEl("div", { cls: "stnd-panel-status-right" });

    // Visibility selector
    const visSelect = statusRight.createEl("select", {
      cls: "dropdown stnd-panel-select stnd-panel-vis-select",
    });
    visSelect.createEl("option", { value: "public", text: "Public" });
    visSelect.createEl("option", { value: "unlisted", text: "Unlisted" });
    visSelect.createEl("option", { value: "private", text: "Private" });

    const currentVis = String(fm.visibility || "public").toLowerCase().trim();
    visSelect.value = ["public", "unlisted", "private"].includes(currentVis)
      ? currentVis
      : "public";

    const updateVisTitle = () => {
      const v = visSelect.value;
      visSelect.title =
        v === "private"
          ? "Private — accessible to you only on standard.garden"
          : v === "unlisted"
          ? "Unlisted — accessible via direct link only"
          : "Public — visible in your garden feed and search";
    };
    updateVisTitle();

    visSelect.addEventListener("change", () => {
      this._setFrontmatter(file, "visibility", visSelect.value);
      updateVisTitle();
    });

    // Overflow (⋯) button in top right when online (or status info button when local)
    if (isConfirmedOnline && !isDesynced) {
      const moreBtn = statusRight.createEl("button", {
        cls: "stnd-panel-header-btn stnd-panel-card-more-btn",
        attr: {
          "aria-label": "More note actions",
          title: "More note actions",
        },
      });
      obsidian_1.setIcon(moreBtn, "more-horizontal");
      moreBtn.addEventListener("click", (evt) => {
        this._showNoteActionMenu(file, fm, evt, {
          isConfirmedOnline,
          isDesynced,
          isOutdated,
          isModifiedLocally,
          remoteContent,
        });
      });
    }

    // ── Helper actions ──
    const publishAction = async (btn) => {
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Publishing…";
      }
      const ok = await this.plugin.garden.publishWithCheck(file);
      if (ok === true) {
        new obsidian_1.Notice(`Standard: "${file.basename}" published.`);
        if (this.plugin.settings.openAfterPublish) {
          this.plugin.garden.viewLiveVersion(file);
        }
        this.render();
      } else if (ok === false) {
        new obsidian_1.Notice(this.plugin.garden.failureMessage("publish", file), 8000);
        this.render();
      } else if (btn) {
        btn.disabled = false;
        this.render();
      }
    };

    const pullAction = async (btn) => {
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Pulling…";
      }
      try {
        let content = remoteContent;
        if (!content) {
          const res = await this.plugin.garden.checkNoteStatus(file);
          content = res?.remoteContent;
        }
        if (content) {
          await this.plugin.app.vault.modify(file, content);
          new obsidian_1.Notice("Standard: Local file updated with remote version.");
          this.plugin.publishStatus?.noteStatuses?.set(file.path, {
            status: "synced",
            timestamp: Date.now(),
          });
          this.plugin.publishStatus?.refreshAll();
          this.render();
        } else {
          new obsidian_1.Notice("Standard: Remote content not found.");
          if (btn) {
            btn.disabled = false;
            this.render();
          }
        }
      } catch (err) {
        console.error("Standard: Error pulling remote content:", err);
        new obsidian_1.Notice("Standard: Error updating local file.");
        if (btn) {
          btn.disabled = false;
          this.render();
        }
      }
    };

    // ── Row 2: Action CTA (Only shown when an action is needed!) ──────────
    const needsAction = !isConfirmedOnline || isModifiedLocally || isOutdated || isDesynced;
    if (needsAction) {
      const primaryContainer = card.createEl("div", { cls: "stnd-panel-primary-action" });

      if (isOutdated) {
        const splitRow = primaryContainer.createEl("div", { cls: "stnd-panel-btn-split" });
        const pullBtn = splitRow.createEl("button", { cls: "btn stnd-panel-btn-primary" });
        obsidian_1.setIcon(pullBtn.createSpan({ cls: "stnd-btn-icon" }), "arrow-down-circle");
        pullBtn.createSpan({ text: "Pull remote" });
        pullBtn.title = "Pull remote version from Garden";
        pullBtn.addEventListener("click", () => pullAction(pullBtn));

        const forceBtn = splitRow.createEl("button", { cls: "btn stnd-panel-btn-secondary" });
        obsidian_1.setIcon(forceBtn.createSpan({ cls: "stnd-btn-icon" }), "upload-cloud");
        forceBtn.createSpan({ text: "Overwrite" });
        forceBtn.title = "Overwrite online version with local note";
        forceBtn.addEventListener("click", () => publishAction(forceBtn));
      } else if (isDesynced) {
        const splitRow = primaryContainer.createEl("div", { cls: "stnd-panel-btn-split" });
        const unpubBtn = splitRow.createEl("button", {
          cls: "btn stnd-panel-btn-primary is-warning",
        });
        obsidian_1.setIcon(unpubBtn.createSpan({ cls: "stnd-btn-icon" }), "trash-2");
        unpubBtn.createSpan({ text: "Remove online" });
        unpubBtn.title = "Delete the online copy from your Garden";
        unpubBtn.addEventListener("click", async () => {
          unpubBtn.disabled = true;
          await this.plugin.garden.deleteOnlineVersion(file);
          this.render();
        });

        const repubBtn = splitRow.createEl("button", { cls: "btn stnd-panel-btn-secondary" });
        obsidian_1.setIcon(repubBtn.createSpan({ cls: "stnd-btn-icon" }), "upload-cloud");
        repubBtn.createSpan({ text: "Republish" });
        repubBtn.title = "Re-enable publish: true and update online";
        repubBtn.addEventListener("click", async () => {
          repubBtn.disabled = true;
          await this.plugin.app.fileManager.processFrontMatter(file, (f) => {
            f.publish = true;
            if ("status" in f) delete f.status;
          });
          await publishAction(repubBtn);
        });
      } else {
        // Local, Queued, or Modified locally
        const publishBtn = primaryContainer.createEl("button", {
          cls: "btn stnd-panel-btn-primary",
        });
        obsidian_1.setIcon(publishBtn.createSpan({ cls: "stnd-btn-icon" }), "upload-cloud");
        publishBtn.createSpan({
          text: isModifiedLocally ? "Publish changes" : "Publish to Garden",
        });
        const visLabel =
          currentVis === "private"
            ? "privately"
            : currentVis === "unlisted"
            ? "as unlisted"
            : "publicly";
        publishBtn.title = isModifiedLocally
          ? `Sync local changes to standard.garden (${visLabel})`
          : `Publish note to standard.garden (${visLabel})`;
        publishBtn.addEventListener("click", () => publishAction(publishBtn));
      }
    }

    // ── Row 3: Live Note Links Toolbar (Only when online) ─────────────────
    const liveUrl =
      isConfirmedOnline && this.plugin.settings.apiUsername
        ? this.plugin.garden.getLiveUrl(file)
        : null;

    if (isConfirmedOnline && liveUrl && !isDesynced) {
      const toolbar = card.createEl("div", { cls: "stnd-panel-toolbar" });

      const viewBtn = toolbar.createEl("button", { cls: "btn stnd-panel-btn" });
      obsidian_1.setIcon(viewBtn.createSpan({ cls: "stnd-btn-icon" }), "external-link");
      viewBtn.createSpan({ text: "Open" });
      viewBtn.title = "Open live note in browser";
      viewBtn.addEventListener("click", () => this.plugin.garden.viewLiveVersion(file));

      const copyBtn = toolbar.createEl("button", { cls: "btn stnd-panel-btn" });
      obsidian_1.setIcon(copyBtn.createSpan({ cls: "stnd-btn-icon" }), "copy");
      copyBtn.createSpan({ text: "Copy link" });
      copyBtn.title = "Copy public URL to clipboard";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(liveUrl);
        new obsidian_1.Notice("Public URL copied to clipboard.");
      });

      const shareBtn = toolbar.createEl("button", { cls: "btn stnd-panel-btn" });
      obsidian_1.setIcon(shareBtn.createSpan({ cls: "stnd-btn-icon" }), "share-2");
      shareBtn.createSpan({ text: "Share" });
      shareBtn.title = "Open share options (Markdown link, embed, short URL)";
      shareBtn.addEventListener("click", () => {
        new StndShareModal(this.plugin.app, file.basename, liveUrl).open();
      });
    }
  }


  // ── Garden Root Note Settings ──────────────────────────────────────────

  _renderGardenSettings(container, file, fm) {
    const isRoot = fm.permalink === "/";
    if (!isRoot) return;

    const section = container.createEl("div", { cls: "stnd-panel-section stnd-panel-garden-profile" });
    const header = section.createEl("div", { cls: "stnd-panel-section-header" });
    header.style.cssText =
      "font-size: var(--font-ui-smaller); font-weight: var(--font-semibold); color: var(--text-faint); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: var(--size-4-2);";
    header.createEl("span", { text: "Garden Profile Settings" });

    const fields = [
      {
        key: "garden-display-name",
        label: "Display name",
        type: "text",
        placeholder: this.plugin?.settings?.apiUsername || "Gardener",
      },
      {
        key: "garden-domain",
        label: "Custom domain",
        type: "text",
        placeholder: "notes.example.com",
      },
      {
        key: "garden-brand",
        label: "Brand logo",
        type: "text",
        placeholder: "URL or false to hide",
      },
      {
        key: "garden-favicon",
        label: "Favicon",
        type: "text",
        placeholder: "https://.../favicon.png",
      },
      {
        key: "garden-avatar",
        label: "Avatar",
        type: "text",
        placeholder: "URL or image path",
      },
      {
        key: "garden-launcher",
        label: "Command Launcher",
        type: "toggle",
        default: true,
      },
      {
        key: "garden-mycelium",
        label: "Mycelium Network",
        type: "toggle",
        default: true,
      },
    ];

    for (const field of fields) {
      this._renderField(section, file, fm, field);
    }
  }

  // ── AI Generate ───────────────────────────────────────────────────────

  _renderAIGenerate(container, file, fm) {
    const section = container.createEl("div", {
      cls: "stnd-panel-section stnd-panel-ai",
    });

    const hasTokens = Object.keys(fm).some(
      (key) =>
        KNOWN_TOKENS.has(key) ||
        key.startsWith("stnd-") ||
        key.startsWith("stnd_"),
    );

    const row = section.createEl("div", { cls: "stnd-panel-ai-row" });
    row.style.display = "flex";
    row.style.gap = "var(--size-4-2)";
    row.style.marginTop = "0";

    if (hasTokens) {
      const resetBtn = row.createEl("button", {
        cls: "btn stnd-panel-btn stnd-panel-btn-secondary",
      });
      obsidian_1.setIcon(resetBtn.createSpan({ cls: "stnd-btn-icon" }), "rotate-ccw");
      resetBtn.createSpan({ text: "Reset" });
      resetBtn.style.flex = "1";
      resetBtn.title = "Clear custom design tokens";

      resetBtn.addEventListener("click", () => {
        new StndConfirmModal(
          this.plugin.app,
          `Remove all design tokens from "${file.basename}"?\n\nThis will delete fonts, colors, rhythm and layout tokens from frontmatter.`,
          "Reset",
          async () => {
            let removed = 0;
            await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
              for (const key of Object.keys(fm)) {
                if (
                  !key.startsWith("garden-") &&
                  !key.startsWith("garden_") &&
                  (KNOWN_TOKENS.has(key) ||
                    key.startsWith("stnd-") ||
                    key.startsWith("stnd_"))
                ) {
                  delete fm[key];
                  removed++;
                }
              }
            });
            new obsidian_1.Notice(
              removed > 0
                ? `Cleared ${removed} design token${removed > 1 ? "s" : ""}.`
                : "No design tokens found.",
            );
            this.plugin.design?.updateBodyClasses();
            this.render();
          },
          () => {},
        ).open();
      });
    }

    const genBtn = row.createEl("button", {
      cls: "btn stnd-panel-btn stnd-panel-btn-ai",
    });
    obsidian_1.setIcon(genBtn.createSpan({ cls: "stnd-btn-icon" }), "sparkles");
    const genLabel = genBtn.createSpan({ text: "Let's Hyphe design this" });
    genBtn.style.flex = "2";
    genBtn.title = "Generate harmonious design tokens with Hyphe AI";

    const view = this;
    genBtn.addEventListener("click", async () => {
      genBtn.disabled = true;
      genLabel.textContent = "Hyphe is designing…";

      try {
        const noteContent = await view.plugin.app.vault.cachedRead(file);
        const tokens = await view.plugin.garden.generateTokens(
          "",
          noteContent,
          fm,
        );
        if (tokens && typeof tokens === "object") {
          const excludedFromAI = new Set(["margin", "margin-block"]);
          await view.plugin.app.fileManager.processFrontMatter(file, (fm) => {
            for (const [key, value] of Object.entries(tokens)) {
              if (KNOWN_TOKENS.has(key) && !excludedFromAI.has(key)) {
                fm[key] = value;
              }
            }
          });
          new obsidian_1.Notice(
            `Hyphe styled this note with ${Object.keys(tokens).length} tokens.`,
          );
        } else {
          new obsidian_1.Notice("No tokens returned.");
        }
      } catch (e) {
        let msg = e.message || "Failed to generate design";
        try {
          const jsonStart = msg.indexOf("{");
          if (jsonStart !== -1) {
            const parsed = JSON.parse(msg.slice(jsonStart));
            if (parsed.error) msg = parsed.error;
          }
        } catch {}
        new obsidian_1.Notice(`Design failed: ${msg}`);
      } finally {
        genBtn.disabled = false;
        genLabel.textContent = "Let's Hyphe design this";
      }
    });
  }

}

Object.assign(StandardGardenView.prototype, designMethods, auditMethods, myceliumMethods);

module.exports = { StandardGardenView, STND_PANEL_VIEW };
