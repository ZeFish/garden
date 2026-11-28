"use strict";

const obsidian_1 = require("obsidian");
const {
  KNOWN_TOKENS,
  isPublishIntent,
} = require("../../constants");
const THEMES = require("../../themes.generated.js");
const { StndConfirmModal } = require("../garden/modals/confirm-modal");
const { openDoc } = require("../../utils/docs.js");
const { DOCS_URLS } = require("../../constants.js");
const { getNoteFrontmatter } = require("../../utils/frontmatter");
const { StatusLegendModal } = require("../publish-status/legend-modal.js");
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
      const active = this.plugin.app.workspace.getActiveFile();
      if (this._pendingFm && file && file.path === this._pendingFm.path) {
        this._pendingFm = null;
      }
      if (this._writing) return;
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

  // ── Frontmatter write helpers ───────────────────────────────────────────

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

  async _setFrontmatterImmediate(file, key, value, extraMutator = null) {
    clearTimeout(this._debounceTimers[key]);
    let snapshot = null;
    this._writing = true;
    try {
      await this.plugin.app.fileManager.processFrontMatter(file, (fm) => {
        if (value === "" || value === null || value === undefined) {
          delete fm[key];
        } else {
          fm[key] = value;
        }
        if (typeof extraMutator === "function") {
          extraMutator(fm);
        }
        snapshot = { ...fm };
      });
      if (snapshot) {
        this._pendingFm = {
          path: file.path,
          fm: snapshot,
          expiresAt: Date.now() + 1000,
        };
      }
    } finally {
      this._writing = false;
      this.plugin.publishStatus?.refreshForFile?.(file);
      this.render();
    }
  }

  _getThemeOptions(fm) {
    const availableThemes = this.plugin.design?.getAvailableThemes
      ? this.plugin.design.getAvailableThemes()
      : Object.keys(THEMES)
          .sort((a, b) => a.localeCompare(b))
          .map((id) => ({
            id,
            name: id.charAt(0).toUpperCase() + id.slice(1),
            source: "standard",
          }));

    const rawTheme = fm?.theme != null ? String(fm.theme).trim().toLowerCase() : "";
    const currentValue = rawTheme === "default" || rawTheme === "standard" ? "" : rawTheme;
    const defaultTheme = this.plugin?.settings?.defaultTheme
      ? String(this.plugin.settings.defaultTheme).trim().toLowerCase()
      : "";

    const options = [
      {
        value: "",
        label: defaultTheme ? `default (${defaultTheme})` : "default",
      },
      ...availableThemes.map((t) => ({
        value: t.id,
        label: t.id,
      })),
    ];

    if (currentValue && !options.some((opt) => opt.value === currentValue)) {
      options.push({ value: currentValue, label: currentValue });
    }

    return { currentValue, options };
  }

  _getNoteState(file, fm) {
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

    const remoteTime = cachedStats?.updated_at
      ? new Date(cachedStats.updated_at).getTime()
      : 0;
    const syncedAt = this.plugin?.settings?.syncedAt?.[file.path] || 0;
    const effectiveRemoteTime = Math.max(remoteTime, syncedAt);
    const localTime = file.stat?.mtime || 0;
    const isModifiedLocally =
      (effectiveRemoteTime > 0 && localTime > effectiveRemoteTime + 3000) ||
      (statusInfo?.status === "changed" && syncedAt < localTime - 3000);

    let statusKey = "local";
    let statusIcon = "stnd-garden-local";
    let statusColor = "var(--stnd-status-local)";
    let statusLabel = "Local";
    let statusTitle = "Local draft — only in your vault";

    if (isDesynced) {
      statusKey = "desynced";
      statusIcon = "stnd-garden-unpublished";
      statusColor = "var(--stnd-status-desynced)";
      statusLabel = "Still online";
      statusTitle = "Unpublished in frontmatter, but still live on standard.garden";
    } else if (isConfirmedOnline) {
      if (isOutdated) {
        statusKey = "outdated";
        statusIcon = "stnd-garden-outdated";
        statusColor = "var(--stnd-status-outdated)";
        statusLabel = "Outdated";
        statusTitle = "Newer version available on standard.garden";
      } else if (isModifiedLocally) {
        statusKey = "modified";
        statusIcon = "stnd-garden-changed";
        statusColor = "var(--stnd-status-modified)";
        statusLabel = "Modified";
        statusTitle = "Local edits not yet synced to Garden";
      } else {
        const vis = String(fm.visibility || "public").toLowerCase().trim();
        statusKey = "synced";
        statusIcon = "stnd-garden";
        statusColor =
          vis === "private"
            ? "var(--stnd-status-private)"
            : vis === "unlisted"
            ? "var(--stnd-status-unlisted)"
            : "var(--stnd-status-synced)";
        statusLabel = "Synced";
        statusTitle = "Up to date with Garden";
      }
    } else if (isPublished) {
      statusKey = "pending";
      statusIcon = "stnd-garden-queued";
      statusColor = "var(--stnd-status-pending)";
      statusLabel = "Queued";
      statusTitle = "Marked for publication — ready to publish";
    }

    const needsAction = !isConfirmedOnline || isModifiedLocally || isOutdated || isDesynced;
    const liveUrl =
      isConfirmedOnline && this.plugin?.settings?.apiUsername
        ? this.plugin.garden.getLiveUrl(file)
        : null;

    return {
      isPublished,
      isConfirmedOnline,
      isDesynced,
      isOutdated,
      isModifiedLocally,
      needsAction,
      remoteContent,
      cachedStats,
      liveUrl,
      statusKey,
      statusIcon,
      statusColor,
      statusLabel,
      statusTitle,
    };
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
    this.topIndicatorEl = null;

    const isConnected = !!this.plugin?.settings?.apiKey;
    const username = this.plugin?.settings?.apiUsername || "";
    const file = isConnected ? this.plugin.app.workspace.getActiveFile() : null;
    const hasPendingFm =
      file &&
      this._pendingFm &&
      this._pendingFm.path === file.path &&
      Date.now() < this._pendingFm.expiresAt;
    const fm = file
      ? (hasPendingFm ? this._pendingFm.fm : getNoteFrontmatter(this.plugin.app, file))
      : null;
    const noteState = file ? this._getNoteState(file, fm) : null;

    // Global header: left = 4-square status icon + @username + stats, right = download chip + menu (⋯)
    const headerEl = container.createEl("div", {
      cls: "stnd-panel-global-header",
    });

    const brandEl = headerEl.createEl("div", {
      cls: "stnd-panel-brand",
    });
    const brandIconEl = brandEl.createSpan({
      cls: "stnd-panel-brand-icon is-clickable",
    });
    obsidian_1.setIcon(brandIconEl, noteState?.statusIcon || "stnd-garden");
    if (noteState?.statusColor) {
      brandIconEl.style.color = noteState.statusColor;
      brandIconEl.title = `Garden: ${noteState.statusLabel} — What do these colors mean?`;
    } else {
      brandIconEl.title = "What do these colors mean?";
    }
    brandIconEl.addEventListener("click", (e) => {
      e.stopPropagation();
      new StatusLegendModal(this.plugin.app).open();
    });

    const brandNameEl = brandEl.createSpan({
      cls: "stnd-panel-brand-name" + (username ? " is-clickable" : ""),
      text: username ? `@${username}` : "Standard Garden",
    });

    if (username) {
      brandNameEl.title = `View @${username} on Standard Garden`;
      brandNameEl.addEventListener("click", () => {
        window.open(`https://standard.garden/@${username}`, "_blank");
      });
    }

    if (noteState?.isConfirmedOnline && noteState.cachedStats && typeof noteState.cachedStats.views === "number") {
      const views = noteState.cachedStats.views;
      const cits = noteState.cachedStats.citations?.length || 0;
      const parts = [`${views} ${views === 1 ? "view" : "views"}`];
      if (cits > 0) {
        parts.push(`${cits} ${cits === 1 ? "citation" : "citations"}`);
      }
      const statsEl = brandEl.createSpan({
        cls: "stnd-panel-brand-stats",
        text: `· ${parts.join(" · ")}`,
      });
      if (noteState.cachedStats.updated_at) {
        const formatted = new Date(noteState.cachedStats.updated_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        statsEl.title = `Last updated online: ${formatted}`;
      }
    }

    const headerRight = headerEl.createEl("div", {
      cls: "stnd-panel-global-header-right",
    });

    if (isConnected) {
      // Vault-wide pending sync & download chips
      const garden = this.plugin.garden;
      garden?.refreshRemoteOnly(); // throttled, non-blocking
      const toSync = garden?.pendingSyncCount || 0;
      if (toSync > 0) {
        const syncChip = headerRight.createEl("button", {
          cls: "stnd-panel-header-btn stnd-panel-sync-chip",
          text: `↑ ${toSync}`,
          attr: {
            "aria-label": `${toSync} note(s) in vault have pending changes — click to sync`,
            title: `${toSync} note(s) in vault have pending changes — click to sync`,
          },
        });
        syncChip.addEventListener("click", async () => {
          await garden.syncAllPublished();
          await garden.refreshRemoteOnly(true);
          this.render();
        });
      }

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
        dlBtn.addEventListener("click", async () => {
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

      const menuBtn = headerRight.createEl("button", {
        cls: "stnd-panel-header-btn stnd-panel-menu-btn",
        attr: {
          "aria-label": "Garden menu",
          title: "Garden menu",
        },
      });
      obsidian_1.setIcon(menuBtn, "more-horizontal");
      menuBtn.addEventListener("click", (evt) => {
        this._showPanelMenu(file, fm, evt, noteState);
      });
    }

    // Not connected: nothing else in the panel can work yet, so show only the
    // way in. One button — no keys, no settings to dig through.
    if (!isConnected) {
      this._renderConnectCard(container);
      return;
    }

    if (!file) {
      const empty = container.createEl("div", { cls: "stnd-panel-empty" });
      empty.createEl("p", { text: "No active note.", cls: "stnd-panel-muted" });
      return;
    }

    this._lastRenderedFile = file;

    // ── 1. Conditional Action Bar + Native Properties Inspector ──
    this._renderFileInfo(container, file, fm, noteState);
    this._renderGardenSettings(container, file, fm);

    // ── 2. Mycelium: Citations & Related Notes online (Collapsible) ──
    this._renderMyceliumSection(container, file);

    // ── 3. Design: Base tokens (Collapsible, only when Design System is enabled) ──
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

  async _publishNote(file, btn = null) {
    const garden = this.plugin.garden;
    if (!garden || !garden.checkApiKeyAndShowModal()) return;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Publishing…";
    }
    const ok = await garden.publishWithCheck(file);
    if (ok === true) {
      new obsidian_1.Notice(`Standard: "${file.basename}" published.`);
      if (this.plugin.settings.openAfterPublish) {
        garden.viewLiveVersion(file);
      }
      this.render();
    } else if (ok === false) {
      new obsidian_1.Notice(garden.failureMessage("publish", file), 8000);
      this.render();
    } else if (btn) {
      btn.disabled = false;
      this.render();
    }
  }

  async _pullNote(file, remoteContent, btn = null) {
    const garden = this.plugin.garden;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Pulling…";
    }
    try {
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
  }

  _showPanelMenu(file, fm, evt, noteState = null) {
    const state = noteState || (file && fm ? this._getNoteState(file, fm) : null);
    const garden = this.plugin.garden;
    const username = this.plugin?.settings?.apiUsername || "";
    const toDownload = garden?.remoteOnly?.length || 0;
    const menu = new obsidian_1.Menu();

    if (file && state?.isConfirmedOnline && !state.isDesynced) {
      menu.addItem((i) =>
        i
          .setTitle("Open online")
          .setIcon("external-link")
          .onClick(() => garden.viewLiveVersion(file)),
      );
      menu.addItem((i) =>
        i
          .setTitle("Copy link")
          .setIcon("copy")
          .onClick(() => garden.copyLiveUrl(file)),
      );
      if (fm && (fm["garden-short"] || fm.garden_short || fm.short_url)) {
        menu.addItem((i) =>
          i
            .setTitle("Copy short link")
            .setIcon("link")
            .onClick(() => garden.copyShortUrl(file)),
        );
      }
      menu.addItem((i) =>
        i
          .setTitle("Share…")
          .setIcon("share-2")
          .onClick(() => garden.shareCurrentNote(file)),
      );
      menu.addSeparator();

      if (state.isOutdated) {
        menu.addItem((i) =>
          i
            .setTitle("Pull remote changes")
            .setIcon("arrow-down-circle")
            .onClick(() => this._pullNote(file, state.remoteContent)),
        );
      }
      menu.addItem((i) =>
        i
          .setTitle(state.isModifiedLocally ? "Publish local changes" : "Force re-publish")
          .setIcon("refresh-cw")
          .onClick(() => this._publishNote(file)),
      );
      menu.addItem((i) =>
        i
          .setTitle("Remove from Garden")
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
          }),
      );
      menu.addSeparator();
    }

    if (garden) {
      menu.addItem((i) =>
        i
          .setTitle("Sync all notes")
          .setIcon("folder-sync")
          .onClick(async () => {
            await garden.syncAllPublished();
            this.render();
          }),
      );
      if (toDownload > 0) {
        menu.addItem((i) =>
          i
            .setTitle(`Download new notes (${toDownload})`)
            .setIcon("download")
            .onClick(async () => {
              await garden.downloadNewOnlineNotes();
              this.render();
            }),
        );
      }
      menu.addItem((i) =>
        i
          .setTitle("Clean unpublished notes online")
          .setIcon("eraser")
          .onClick(async () => {
            await garden.cleanUnpublishedNotes();
            this.render();
          }),
      );
      menu.addSeparator();
    }

    if (username) {
      menu.addItem((i) =>
        i
          .setTitle(`Open @${username}`)
          .setIcon("globe")
          .onClick(() => window.open(`https://standard.garden/@${username}`, "_blank")),
      );
    }

    menu.addItem((i) =>
      i
        .setTitle("Status & colors guide")
        .setIcon("help-circle")
        .onClick(() => new StatusLegendModal(this.plugin.app).open()),
    );
    menu.addItem((i) =>
      i
        .setTitle("Garden settings")
        .setIcon("settings")
        .onClick(() => {
          this.plugin.app.setting?.open?.();
          this.plugin.app.setting?.openTabById?.(this.plugin.manifest.id);
        }),
    );

    if (evt && evt.clientX != null && evt.clientY != null && evt.clientX > 0 && evt.clientY > 0) {
      menu.showAtMouseEvent(evt);
    } else {
      const target = evt?.target?.closest ? evt.target.closest("button") : evt?.target;
      const rect = target?.getBoundingClientRect?.();
      if (rect) {
        menu.showAtPosition({ x: Math.round(rect.left), y: Math.round(rect.bottom + 4) });
      } else {
        menu.showAtMouseEvent(evt);
      }
    }
  }

  // ── File Info Section (Action Bar + Properties Inspector) ──────────────

  _renderFileInfo(container, file, fm, noteState = null) {
    if (!this.plugin.settings.apiKey) return;

    if (file && this.plugin.publishStatus) {
      this.plugin.publishStatus.triggerStatusCheck(file);
    }

    const state = noteState || this._getNoteState(file, fm);
    const {
      isPublished,
      isConfirmedOnline,
      isDesynced,
      isOutdated,
      isModifiedLocally,
      needsAction,
      remoteContent,
      cachedStats,
      liveUrl,
      statusKey,
      statusLabel,
      statusTitle,
    } = state;

    if (isConfirmedOnline && !cachedStats && !this.isLoadingStats) {
      this.loadNoteStats(file);
    }

    const currentVis = String(fm.visibility || "public").toLowerCase().trim();
    const resolvedVis = ["public", "unlisted", "private"].includes(currentVis)
      ? currentVis
      : "public";

    // ── A. Conditional Action Bar (Only when action needed) ──
    if (needsAction) {
      const actionBar = container.createEl("div", { cls: "stnd-panel-action-bar" });

      if (isOutdated) {
        const splitRow = actionBar.createEl("div", { cls: "stnd-panel-btn-split" });
        const pullBtn = splitRow.createEl("button", { cls: "btn stnd-panel-btn-primary" });
        obsidian_1.setIcon(pullBtn.createSpan({ cls: "stnd-btn-icon" }), "arrow-down-circle");
        pullBtn.createSpan({ text: "Pull remote" });
        pullBtn.title = "Pull remote version from Garden";
        pullBtn.addEventListener("click", () => this._pullNote(file, remoteContent, pullBtn));

        const forceBtn = splitRow.createEl("button", { cls: "btn stnd-panel-btn-secondary" });
        obsidian_1.setIcon(forceBtn.createSpan({ cls: "stnd-btn-icon" }), "upload-cloud");
        forceBtn.createSpan({ text: "Overwrite" });
        forceBtn.title = "Overwrite online version with local note";
        forceBtn.addEventListener("click", () => this._publishNote(file, forceBtn));
      } else if (isDesynced) {
        const splitRow = actionBar.createEl("div", { cls: "stnd-panel-btn-split" });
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
          await this._setFrontmatterImmediate(file, "publish", true, (f) => {
            if ("status" in f) delete f.status;
          });
          await this._publishNote(file, repubBtn);
        });
      } else {
        const publishBtn = actionBar.createEl("button", {
          cls: "btn stnd-panel-btn-primary",
        });
        obsidian_1.setIcon(publishBtn.createSpan({ cls: "stnd-btn-icon" }), "upload-cloud");
        publishBtn.createSpan({
          text: isModifiedLocally ? "Publish changes" : "Publish to Garden",
        });
        const visLabel =
          resolvedVis === "private"
            ? "privately"
            : resolvedVis === "unlisted"
            ? "as unlisted"
            : "publicly";
        publishBtn.title = isModifiedLocally
          ? `Sync local changes to standard.garden (${visLabel})`
          : `Publish note to standard.garden (${visLabel})`;
        publishBtn.addEventListener("click", () => this._publishNote(file, publishBtn));
      }
    }

    // ── B. Native Properties Inspector Grid ──
    const propsEl = container.createEl("div", { cls: "stnd-props" });

    const addPropRow = (iconName, keyLabel, valueBuilder) => {
      const row = propsEl.createEl("div", { cls: "stnd-prop-row" });
      const keyEl = row.createEl("div", { cls: "stnd-prop-key" });
      const iconEl = keyEl.createSpan({ cls: "stnd-prop-icon" });
      obsidian_1.setIcon(iconEl, iconName);
      keyEl.createSpan({ cls: "stnd-prop-key-label", text: keyLabel });
      const valEl = row.createEl("div", { cls: "stnd-prop-val" });
      valueBuilder(valEl);
      return row;
    };

    // 1. publish
    addPropRow("check-square", "publish", (valEl) => {
      const cb = valEl.createEl("input", {
        type: "checkbox",
        cls: "metadata-input-checkbox stnd-prop-checkbox",
      });
      cb.checked = isPublished;
      cb.title = "Toggle publish frontmatter property";
      cb.addEventListener("change", () => {
        this._setFrontmatterImmediate(
          file,
          "publish",
          cb.checked,
          cb.checked ? (f) => { if ("status" in f) delete f.status; } : null,
        );
      });
    });

    // 2. visibility
    addPropRow("eye", "visibility", (valEl) => {
      const wrap = valEl.createEl("div", { cls: "stnd-prop-select-wrap" });
      const visSelect = wrap.createEl("select", { cls: "stnd-prop-select" });
      visSelect.createEl("option", { value: "public", text: "public" });
      visSelect.createEl("option", { value: "unlisted", text: "unlisted" });
      visSelect.createEl("option", { value: "private", text: "private" });
      visSelect.value = resolvedVis;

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
        updateVisTitle();
        this._setFrontmatterImmediate(file, "visibility", visSelect.value);
      });

      const chev = wrap.createSpan({ cls: "stnd-prop-select-chevron" });
      obsidian_1.setIcon(chev, "chevron-down");
    });

    // 3. theme
    addPropRow("palette", "theme", (valEl) => {
      const wrap = valEl.createEl("div", { cls: "stnd-prop-select-wrap" });
      const themeSelect = wrap.createEl("select", { cls: "stnd-prop-select" });
      const { currentValue, options } = this._getThemeOptions(fm);
      for (const opt of options) {
        const optEl = themeSelect.createEl("option", {
          value: opt.value,
          text: opt.label,
        });
        if (opt.value === currentValue) optEl.selected = true;
      }
      themeSelect.value = currentValue;
      themeSelect.title = "Select per-note theme (updates frontmatter)";

      themeSelect.addEventListener("change", async () => {
        await this._setFrontmatterImmediate(file, "theme", themeSelect.value || null);
        await this.plugin.design?.updateBodyClasses?.(true, this._pendingFm?.fm || null);
      });

      const chev = wrap.createSpan({ cls: "stnd-prop-select-chevron" });
      obsidian_1.setIcon(chev, "chevron-down");
    });

    // 4. link (when confirmed online and liveUrl and not desynced)
    if (isConfirmedOnline && liveUrl && !isDesynced) {
      addPropRow("link", "link", (valEl) => {
        const shortUrl = fm["garden-short"] ?? fm.garden_short ?? fm.short_url;
        const displayRaw = shortUrl ? String(shortUrl).trim() : liveUrl;
        const displayText = displayRaw.replace(/^https?:\/\//, "");

        const linkEl = valEl.createEl("a", {
          cls: "stnd-prop-link",
          text: displayText,
        });
        linkEl.title = `Open ${liveUrl}`;
        linkEl.addEventListener("click", (e) => {
          e.preventDefault();
          this.plugin.garden.viewLiveVersion(file);
        });

        const actionsEl = valEl.createEl("div", { cls: "stnd-prop-link-actions" });

        const copyBtn = actionsEl.createEl("button", {
          cls: "stnd-prop-icon-btn",
          attr: {
            "aria-label": "Copy link",
            title: "Copy public URL",
          },
        });
        obsidian_1.setIcon(copyBtn, "copy");
        copyBtn.addEventListener("click", () => {
          this.plugin.garden.copyLiveUrl(file);
        });

        const shareBtn = actionsEl.createEl("button", {
          cls: "stnd-prop-icon-btn",
          attr: {
            "aria-label": "Share",
            title: "Share note",
          },
        });
        obsidian_1.setIcon(shareBtn, "share-2");
        shareBtn.addEventListener("click", () => {
          this.plugin.garden.shareCurrentNote(file);
        });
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
