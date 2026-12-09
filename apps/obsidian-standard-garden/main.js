"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");

const { resolveSettings } = require("./src/constants");
const {
  parseFolderList,
  coveringFolder,
  addFolder,
  removeFolder,
} = require("./src/utils/folders");

// ─── Plugin (orchestrator) ─────────────────────────────────────────────────────
// Loads the core modules (design-system, garden) and the feature modules, then
// wires the user-facing surfaces — side panel, settings tab, ribbon icons, and
// commands — delegating the work to the modules that own it. All theming lives in
// `this.design`; all publish/AI lives in `this.garden`.

class StandardPlugin extends obsidian_1.Plugin {
  constructor() {
    super(...arguments);
    this.features = [];
  }

  async onload() {
    const start = performance.now();
    document.body.classList.add("stnd");

    // Register the URI handler synchronously at the very start of onload() so
    // cold launches from Safari on iOS (obsidian://standard-connect?…) never
    // fail with "Unrecognized URI action" before onLayoutReady fires.
    this._pendingConnectParams = null;
    this.registerObsidianProtocolHandler("standard-connect", (params) => {
      if (this.garden) {
        this.garden.handleConnectCallback(params);
      } else {
        this._pendingConnectParams = params;
      }
    });

    // The brand mark and its state variants — registered first: the ribbon,
    // the panel and the status icon all name them.
    require("./src/brand.js").registerBrandIcons(obsidian_1.addIcon);

    // Sync Obsidian's theme class to standard's data-theme attribute
    const syncTheme = () => {
      const isDark = document.body.classList.contains("theme-dark");
      const next = isDark ? "dark" : "light";
      if (document.body.getAttribute("data-theme") !== next) {
        document.body.setAttribute("data-theme", next);
      }
    };
    syncTheme();
    this.registerEvent(this.app.workspace.on("css-change", syncTheme));

    // ─── Phase 1: Minimal Data Load ──────────────────────────────────────────
    // loadData() is the primary bottleneck if data.json is large.
    await this.loadSettings();

    // ─── Phase 2: Critical Visual Path ───────────────────────────────────────
    // Only load what's needed for the immediate theme and CSS injection.
    const {
      DesignSystemFeature,
    } = require("./src/features/design-system/index.js");

    if (this.settings.enableDesignSystem) {
      this.design = new DesignSystemFeature(this.app, this);
      this.features.push(this.design);

      const { SlidesFeature } = require("./src/features/slides/index.js");
      this.slides = new SlidesFeature(this.app, this);
      this.features.push(this.slides);
    }

    // Load visual features in parallel
    await Promise.all(this.features.map(f => f.load()));

    // Inject the last session's visual state (classes, theme, tokens)
    // synchronously so the UI is themed before the first render.
    if (this.design) {
      this.design.applyStartupSnapshotSynchronously();
    }

    // ─── Phase 3: Deferred Registration ──────────────────────────────────────
    // Everything else (functional features, icons, commands) is deferred to
    // onLayoutReady. This unblocks the Obsidian loader almost immediately.
    this.app.workspace.onLayoutReady(() => {
      this.loadRemainingFeatures(start);
    });
  }

  async loadRemainingFeatures(startTime) {
    // Lazy-require functional features
    const { GardenFeature } = require("./src/features/garden/index.js");
    const {
      PublishStatusFeature,
    } = require("./src/features/publish-status/index.js");
    const {
      SyntaxPreviewFeature,
    } = require("./src/features/syntax-preview/index.js");
    const {
      MyceliumFeature,
    } = require("./src/features/mycelium/index.js");
    const {
      OnlineFollowUpFeature,
    } = require("./src/features/online-follow-up/index.js");
    const {
      FeedFeature,
    } = require("./src/features/feed/index.js");

    this.garden = new GardenFeature(this.app, this);
    this.features.push(this.garden);

    // Replay any obsidian://standard-connect URI captured during cold startup
    // before onLayoutReady finished.
    if (this._pendingConnectParams) {
      const pending = this._pendingConnectParams;
      this._pendingConnectParams = null;
      this.garden.handleConnectCallback(pending);
    }

    const functionalInstances = [];
    this.publishStatus = new PublishStatusFeature(this.app, this);
    functionalInstances.push(this.publishStatus);
    functionalInstances.push(new FeedFeature(this.app, this));
    // A note that leaves the vault (deleted, moved out, switched off) is offered
    // for removal from the garden too.
    this.onlineFollowUp = new OnlineFollowUpFeature(this.app, this);
    functionalInstances.push(this.onlineFollowUp);
    if (this.settings.enableSyntaxPreview) {
      this.syntaxPreview = new SyntaxPreviewFeature(this.app, this);
      functionalInstances.push(this.syntaxPreview);
    }

    // Mycelium is always loaded: with ghost links and the compost footer off
    // (the default) it does no work, and without it their switches do nothing.
    this.mycelium = new MyceliumFeature(this.app, this);
    functionalInstances.push(this.mycelium);

    this.features.push(...functionalInstances);

    // Load functional features in parallel
    await Promise.all(
      functionalInstances.map((f) => (f.load ? f.load() : Promise.resolve())),
    );

    // Register side panel view
    const {
      StandardGardenView,
      STND_PANEL_VIEW,
    } = require("./src/features/panel/index.js");
    this.registerView(
      STND_PANEL_VIEW,
      (leaf) => {
        const view = new StandardGardenView(leaf, this);
        this.panel = view;
        return view;
      },
    );

    // Add settings tab
    const { StandardSettingTab } = require("./src/features/settings/index.js");
    this.settingTab = new StandardSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);

    // ─── Ribbon icon ─────────────────────────────────────────────────────────
    this.addRibbonIcon("stnd-garden", "Standard Garden Panel", () => {
      this.activatePanel();
    });

    // Reveal Garden panel only once upon initial installation
    if (this.isFirstInstall && !this.settings.panelOpenedOnInstall) {
      this.activatePanel();
      this.settings.panelOpenedOnInstall = true;
      await this.saveSettings();
    }

    // ─── Commands ────────────────────────────────────────────────────────────
    const { STND_PANEL_VIEW: PANEL_ID } = require("./src/features/panel/index.js");

    // Right-click a folder → add/remove it from the Garden-wide ignore list.
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!(file instanceof obsidian_1.TFolder) || file.isRoot()) return;
        const cover = coveringFolder(file.path, parseFolderList(this.settings.excludedFolders));
        const own = cover && cover.toLowerCase() === file.path.toLowerCase();
        if (cover && !own) return; // already covered by an ignored parent folder
        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(own ? "Garden: stop ignoring this folder" : "Garden: ignore this folder")
            .setIcon(own ? "eye" : "eye-off")
            .onClick(async () => {
              this.settings.excludedFolders = own
                ? removeFolder(this.settings.excludedFolders, file.path)
                : addFolder(this.settings.excludedFolders, file.path);
              await this.saveSettings();
              this.publishStatus?.refreshAll?.();
              window.stndRefreshMycelium?.(null, true);
              new obsidian_1.Notice(
                own
                  ? `Garden: "${file.path}" is no longer ignored.`
                  : `Garden: "${file.path}" is now ignored.`,
              );
            }),
        );
      }),
    );

    // 1. Navigation & Views
    this.addCommand({
      id: "open-stnd-panel",
      name: "Open Garden panel",
      callback: () => this.activatePanel(PANEL_ID),
    });
    this.addCommand({
      id: "open-settings",
      name: "Open settings",
      callback: () => {
        if (this.app.setting) {
          this.app.setting.open();
          this.app.setting.openTabById(this.manifest.id);
        }
      },
    });

    this.addCommand({
      id: "paste-connect-code",
      name: "Paste connection code",
      callback: () => this.garden.promptConnectCode(),
    });

    // 2. Note Publishing & URLs
    this.addCommand({
      id: "publish-current-note",
      name: "Plant seed (Publish current note)",
      callback: () => this.garden.publishCurrentNote(),
    });
    this.addCommand({
      id: "unpublish-current-note",
      name: "Uproot seed (Remove from garden)",
      callback: () => this.garden.unpublishCurrentNote(),
    });
    this.addCommand({
      id: "view-live-version",
      name: "View live version",
      callback: () => this.garden.viewLiveVersion(),
    });
    this.addCommand({
      id: "copy-live-url",
      name: "Copy live URL to clipboard",
      callback: () => this.garden.copyLiveUrl(),
    });
    this.addCommand({
      id: "copy-short-url",
      name: "Copy short URL (garden-short) to clipboard",
      callback: () => this.garden.copyShortUrl(),
    });
    this.addCommand({
      id: "share-current-note",
      name: "Share note (Open share dialog)",
      callback: () => this.garden.shareCurrentNote(),
    });
    this.addCommand({
      id: "check-note-status",
      name: "Check garden publication status",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new obsidian_1.Notice("Standard: Open a Markdown note.");
          return;
        }
        new obsidian_1.Notice("Standard: Checking online status...");
        const res = await this.garden.checkNoteStatus(file);
        if (res.status === "synced") {
          new obsidian_1.Notice(`Standard: "${file.basename}" is up to date online.`);
        } else if (res.status === "outdated") {
          new obsidian_1.Notice(`Standard: A newer version of "${file.basename}" exists online.`);
        } else if (res.status === "changed") {
          new obsidian_1.Notice(`Standard: "${file.basename}" has local changes that are not published.`);
        } else if (res.status === "unpublished") {
          new obsidian_1.Notice(`Standard: "${file.basename}" is not published online yet.`);
        } else {
          new obsidian_1.Notice(`Standard: Could not check the status of "${file.basename}".`);
        }
      },
    });

    // 3. Visibility
    this.addCommand({
      id: "set-visibility-public",
      name: "Set visibility: Public",
      callback: () => this.garden.setNoteVisibility("public"),
    });
    this.addCommand({
      id: "set-visibility-unlisted",
      name: "Set visibility: Unlisted",
      callback: () => this.garden.setNoteVisibility("unlisted"),
    });
    this.addCommand({
      id: "set-visibility-private",
      name: "Set visibility: Private",
      callback: () => this.garden.setNoteVisibility("private"),
    });
    this.addCommand({
      id: "cycle-visibility",
      name: "Cycle visibility (Public / Unlisted / Private)",
      callback: () => this.garden.cycleNoteVisibility(),
    });

    // 4. Synchronization & Vault Maintenance
    this.addCommand({
      id: "sync-all-published",
      name: "Tend the garden (Sync all notes)",
      callback: () => this.garden.syncAllPublished(),
    });
    this.addCommand({
      id: "download-new-notes",
      name: "Harvest seeds (Download new notes from garden)",
      callback: () => this.garden.downloadNewOnlineNotes(),
    });
    this.addCommand({
      id: "show-sync-journal",
      name: "Garden activity (Show the sync journal)",
      callback: () => this.garden.showJournal(),
    });
    this.addCommand({
      id: "clean-unpublished-notes",
      name: "Prune garden (Clean up unpublished notes)",
      callback: () => this.garden.cleanUnpublishedNotes(),
    });

    // 5. Hyphe AI
    this.addCommand({
      id: "ask-garden-ai",
      name: "Ask Hyphe",
      callback: () => this.garden.askGardenAI(),
    });

    // 6. Design System & Typography
    this.addCommand({
      id: "set-note-theme",
      name: "Set note theme",
      callback: () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new obsidian_1.Notice("Standard: Open a Markdown note to set its theme.");
          return;
        }
        const { ThemeSuggestModal } = require("./src/features/design-system/modals/theme-modal.js");
        new ThemeSuggestModal(this.app, this, file).open();
      },
    });
    this.addCommand({
      id: "clear-theme-cache",
      name: "Clear theme & font cache (Force reload)",
      callback: async () => {
        if (this.design?.clearCachesAndRebuild) {
          await this.design.clearCachesAndRebuild();
        }
      },
    });
    this.addCommand({
      id: "reset-note-tokens",
      name: "Reset note styling (Clear design tokens)",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new obsidian_1.Notice("Standard: Open a Markdown note.");
          return;
        }
        const { KNOWN_TOKENS } = require("./src/constants");
        let removed = 0;
        await this.app.fileManager.processFrontMatter(file, (fm) => {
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
            ? `Standard: ${removed} design token(s) cleared.`
            : "Standard: No custom tokens on this note.",
        );
      },
    });


    const end = performance.now();
    console.log(
      `[Standard] Fully loaded in ${Math.round(end - startTime)}ms (Visuals ready at ~150ms)`,
    );
  }

  async onunload() {
    document.body.classList.remove("stnd");
    document.body.removeAttribute("data-theme");
    for (const feature of [...this.features].reverse()) {
      try {
        if (typeof feature.unload === "function") {
          await feature.unload();
        }
      } catch (e) {
        console.error("[Standard] Error unloading feature:", e);
      }
    }
    this.features = [];
  }

  async activatePanel(viewId) {
    const { STND_PANEL_VIEW } = require("./src/features/panel/index.js");
    const id = viewId || STND_PANEL_VIEW;
    const existing = this.app.workspace.getLeavesOfType(id);
    if (existing.length) {
      this.app.workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = this.app.workspace.getRightLeaf(false);
    await leaf.setViewState({ type: id, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  // The design system and the editor suggestions are opt-in, so on a fresh install
  // neither exists yet when the person switches one on. Build it then, instead of
  // making them restart Obsidian (and instead of calling a feature that is not there).
  async ensureDesign() {
    if (this.design) return this.design;
    const { DesignSystemFeature } = require("./src/features/design-system/index.js");
    this.design = new DesignSystemFeature(this.app, this);
    this.features.push(this.design);
    if (!this.slides) {
      const { SlidesFeature } = require("./src/features/slides/index.js");
      this.slides = new SlidesFeature(this.app, this);
      this.features.push(this.slides);
      await this.slides.load();
    }
    await this.design.load();
    return this.design;
  }

  async ensureSyntaxPreview() {
    if (this.syntaxPreview) return this.syntaxPreview;
    const { SyntaxPreviewFeature } = require("./src/features/syntax-preview/index.js");
    this.syntaxPreview = new SyntaxPreviewFeature(this.app, this);
    this.features.push(this.syntaxPreview);
    await this.syntaxPreview.load();
    return this.syntaxPreview;
  }

  updateRibbonIconsVisibility() {
    // No-op depuis le nettoyage des icônes du ruban
  }

  async loadSettings() {
    const data = await this.loadData();
    this.isFirstInstall = data === null;
    this.settings = resolveSettings(data);

    // --- MIGRATION: Purge obsolete Chisel keys & massive caches from data.json ---
    const OBSOLETE_KEYS = [
      "scrollMap",
      "enableScrollMap",
      "seedbeds",
      "enableSeedbeds",
      "mediaManager",
      "dailyNav",
      "enableDailyNav",
      "eink",
      "enableEink",
      "linkAssist",
      "snippets",
      "enableSnippets",
      "hotFolder",
      "interface",
      "base64",
      "enableBase64Fold",
      "systemTray",
      "enableTheme",
      "themeCache",
      "designSystem",
    ];
    let needsPurge = false;
    for (const key of OBSOLETE_KEYS) {
      if (key in this.settings) {
        delete this.settings[key];
        needsPurge = true;
      }
    }
    if (this.settings.snippets && this.settings.snippets.globalCache) {
      delete this.settings.snippets.globalCache;
      needsPurge = true;
    }
    if (needsPurge) {
      console.log("[Standard] Purging obsolete keys from data.json...");
      await this.saveSettings();
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

module.exports = StandardPlugin;
