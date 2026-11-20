"use strict";

const { MarkdownView, Notice } = require("obsidian");
const { getArchivedStatus } = require("../engine/evaluator.js");

const BANNER_CLASS = "stnd-archive-banner";

class ArchivedBannerManager {
  constructor(app, plugin, archiveService) {
    this.app = app;
    this.plugin = plugin;
    this.archiveService = archiveService;
  }

  load() {
    this.plugin.registerEvent(
      this.app.workspace.on("file-open", () => this.refreshAll()),
    );
    this.plugin.registerEvent(
      this.app.workspace.on("layout-change", () => this.refreshAll()),
    );
    this.plugin.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        this.refreshForFile(file);
      }),
    );
    this.plugin.registerEvent(
      this.app.vault.on("rename", (file) => {
        this.refreshForFile(file);
      }),
    );
    this.app.workspace.onLayoutReady(() => this.refreshAll());
  }

  unload() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      this.removeBanner(leaf);
    });
  }

  refreshAll() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view instanceof MarkdownView) {
        this.renderLeaf(leaf);
      }
    });
  }

  refreshForFile(file) {
    if (!file) return;
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view instanceof MarkdownView && leaf.view.file?.path === file.path) {
        this.renderLeaf(leaf);
      }
    });
  }

  removeBanner(leaf) {
    const contentEl = leaf?.view?.contentEl;
    if (!contentEl) return;
    const existing = contentEl.querySelectorAll(`.${BANNER_CLASS}`);
    for (const el of existing) el.remove();
  }

  renderLeaf(leaf) {
    const view = leaf.view;
    const file = view?.file;
    const contentEl = view?.contentEl;
    if (!contentEl) return;

    if (!file || file.extension !== "md") {
      this.removeBanner(leaf);
      return;
    }

    const cache = this.app.metadataCache.getFileCache(file);
    const status = getArchivedStatus({
      filePath: file.path,
      frontmatter: cache?.frontmatter,
      archiveRoot: this.plugin.data.settings.archiveRoot,
    });

    if (!status.isArchived) {
      this.removeBanner(leaf);
      return;
    }

    const existingAll = contentEl.querySelectorAll(`.${BANNER_CLASS}`);
    let banner = existingAll[0] || null;
    for (let i = 1; i < existingAll.length; i += 1) {
      existingAll[i].remove();
    }

    if (!banner) {
      banner = document.createElement("div");
      banner.className = BANNER_CLASS;
      contentEl.prepend(banner);
    }

    banner.empty();

    const textEl = banner.createSpan({ cls: "stnd-archive-banner-text" });
    const btn = banner.createEl("button", { cls: "stnd-archive-banner-btn" });

    if (status.inArchiveRoot && status.archivedFrom !== null) {
      const origin = status.archivedFrom || "vault root";
      const datePart = status.archivedAt ? `Archived on ${status.archivedAt}` : "Archived";
      textEl.setText(`${datePart} · from ${origin}`);
      btn.setText("Wake up");
      btn.setAttr("aria-label", `Restore note to ${origin}`);
    } else if (status.inArchiveRoot) {
      const datePart = status.archivedAt ? `Archived on ${status.archivedAt}` : "Archived";
      textEl.setText(datePart);
      btn.setText("Wake up");
      btn.setAttr("aria-label", "Restore note to vault root");
    } else {
      textEl.setText("Marked as archived");
      btn.setText("Clear archived status");
      btn.setAttr("aria-label", "Remove archived metadata in place without moving the note");
    }

    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        const res = await this.archiveService.wakeFile(file);
        new Notice(
          res.moved
            ? `Standard Archive: Restored to ${res.to}`
            : "Standard Archive: Cleared archived status.",
        );
        this.refreshAll();
      } catch (err) {
        btn.disabled = false;
        new Notice(`Standard Archive: Could not wake note (${err?.message || err}).`);
      }
    });
  }
}

module.exports = { ArchivedBannerManager };
