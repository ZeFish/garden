"use strict";

const { Notice, Plugin } = require("obsidian");
const { normalizePluginData } = require("./settings-schema.js");
const { getArchivedStatus } = require("./features/engine/evaluator.js");
const { ActivityTracker } = require("./features/activity/index.js");
const { ArchiveService } = require("./features/archive/index.js");
const { ArchivedBannerManager } = require("./features/ui/banner.js");
const { PreviewSweepModal, ConfirmProtectedArchiveModal } = require("./features/ui/modals.js");
const { StandardArchiveSettingTab } = require("./features/settings/index.js");

class StandardArchivePlugin extends Plugin {
  async onload() {
    this.data = normalizePluginData(await this.loadData());

    this.activityTracker = new ActivityTracker(this.app, this);
    this.archiveService = new ArchiveService(this.app, this, this.activityTracker, {
      notify: (msg) => new Notice(msg),
    });
    this.bannerManager = new ArchivedBannerManager(this.app, this, this.archiveService);

    this.activityTracker.load();
    this.archiveService.load();
    this.bannerManager.load();

    this.addSettingTab(new StandardArchiveSettingTab(this.app, this));
    this.registerCommands();
  }

  async onunload() {
    if (this.bannerManager) this.bannerManager.unload();
    if (this.archiveService) this.archiveService.unload();
    if (this.activityTracker) await this.activityTracker.unload();
  }

  async savePluginData() {
    await this.saveData(this.data);
  }

  registerCommands() {
    this.addCommand({
      id: "preview-archive-sweep",
      name: "Preview archive sweep",
      callback: () => {
        const candidates = this.archiveService.collectCandidates();
        new PreviewSweepModal(this.app, this.archiveService, candidates).open();
      },
    });

    this.addCommand({
      id: "run-archive-sweep-now",
      name: "Run archive sweep now",
      callback: async () => {
        await this.archiveService.runSweep({ silentWhenEmpty: false });
        this.bannerManager.refreshAll();
      },
    });

    this.addCommand({
      id: "archive-current-note-now",
      name: "Archive current note now",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new Notice("Standard Archive: Open a Markdown note first.");
          return;
        }
        const check = this.archiveService.checkManualArchive(file);
        if (check.alreadyArchived) {
          new Notice("Standard Archive: This note is already archived.");
          return;
        }
        const executeArchive = async () => {
          const res = await this.archiveService.archiveFile(file, {
            destinationPath: check.destinationPath,
            ruleId: check.rule ? check.rule.id : null,
          });
          new Notice(`Standard Archive: Moved to ${res.to}`);
          this.bannerManager.refreshAll();
        };

        if (check.immunity.immune) {
          new ConfirmProtectedArchiveModal(this.app, {
            file,
            reason: check.immunity.reason,
            destinationPath: check.destinationPath,
            onConfirm: executeArchive,
          }).open();
          return;
        }
        await executeArchive();
      },
    });

    this.addCommand({
      id: "wake-up-current-note",
      name: "Wake up current note",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new Notice("Standard Archive: Open a Markdown note first.");
          return;
        }
        const cache = this.app.metadataCache.getFileCache(file);
        const status = getArchivedStatus({
          filePath: file.path,
          frontmatter: cache?.frontmatter,
          archiveRoot: this.data.settings.archiveRoot,
        });
        if (!status.isArchived) {
          new Notice("Standard Archive: This note is not archived.");
          return;
        }
        const res = await this.archiveService.wakeFile(file);
        new Notice(
          res.moved
            ? `Standard Archive: Restored to ${res.to}`
            : "Standard Archive: Cleared archived status.",
        );
        this.bannerManager.refreshAll();
      },
    });

    this.addCommand({
      id: "protect-current-note",
      name: "Protect current note from archiving",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") {
          new Notice("Standard Archive: Open a Markdown note first.");
          return;
        }
        await this.archiveService.protectFile(file);
        new Notice(`Standard Archive: Protected "${file.basename}" (archive: never).`);
      },
    });
  }
}

module.exports = StandardArchivePlugin;
