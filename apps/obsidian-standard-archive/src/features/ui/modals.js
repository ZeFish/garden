"use strict";

const { Modal, Notice } = require("obsidian");

class PreviewSweepModal extends Modal {
  constructor(app, archiveService, candidates) {
    super(app);
    this.archiveService = archiveService;
    this.items = candidates.map((c) => ({ ...c, selected: true }));
  }

  onOpen() {
    this.render();
  }

  onClose() {
    this.contentEl.empty();
  }

  render() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Preview archive sweep" });

    if (this.items.length === 0) {
      contentEl.createEl("p", {
        cls: "stnd-archive-preview-summary",
        text: "No notes are currently eligible for archiving.",
      });
      const footer = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
      const closeBtn = footer.createEl("button", { text: "Close" });
      closeBtn.addEventListener("click", () => this.close());
      return;
    }

    const selectedCount = this.items.filter((i) => i.selected).length;
    contentEl.createEl("p", {
      cls: "stnd-archive-preview-summary",
      text: `${this.items.length} eligible note(s). Review below before moving anything.`,
    });

    const listEl = contentEl.createDiv({ cls: "stnd-archive-preview-list" });
    for (const item of this.items) {
      const row = listEl.createDiv({ cls: "stnd-archive-preview-row" });

      const checkbox = row.createEl("input", { type: "checkbox" });
      checkbox.checked = item.selected;
      checkbox.addEventListener("change", () => {
        item.selected = checkbox.checked;
        this.updateConfirmButton();
      });

      const meta = row.createDiv({ cls: "stnd-archive-preview-meta" });
      meta.createDiv({ cls: "stnd-archive-preview-title", text: item.file.basename });
      const ruleLabel = item.rule ? item.rule.name : item.reason;
      meta.createDiv({
        cls: "stnd-archive-preview-detail",
        text: `${ruleLabel} · ${item.inactiveDays}d inactive (threshold ${item.thresholdDays}d)`,
      });
      meta.createDiv({
        cls: "stnd-archive-preview-path",
        text: `${item.file.path} → ${item.destinationPath}`,
      });

      const protectBtn = row.createEl("button", { text: "Protect" });
      protectBtn.setAttr("aria-label", "Set archive: never on this note");
      protectBtn.addEventListener("click", async () => {
        protectBtn.disabled = true;
        try {
          await this.archiveService.protectFile(item.file);
          this.items = this.items.filter((x) => x !== item);
          new Notice(`Standard Archive: Protected "${item.file.basename}" (archive: never).`);
          this.render();
        } catch (err) {
          protectBtn.disabled = false;
          new Notice(`Standard Archive: Could not protect note (${err?.message || err}).`);
        }
      });
    }

    const footer = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    this.confirmBtn = footer.createEl("button", {
      cls: "mod-cta",
      text: `Archive selected (${selectedCount})`,
    });
    this.confirmBtn.disabled = selectedCount === 0;
    this.confirmBtn.addEventListener("click", async () => {
      const chosen = this.items.filter((i) => i.selected);
      if (chosen.length === 0) return;
      this.confirmBtn.disabled = true;
      this.confirmBtn.setText("Archiving…");
      await this.archiveService.runSweep({
        files: chosen.map((c) => ({
          file: c.file,
          destinationPath: c.destinationPath,
          ruleId: c.rule ? c.rule.id : null,
        })),
      });
      this.close();
    });
  }

  updateConfirmButton() {
    if (!this.confirmBtn) return;
    const count = this.items.filter((i) => i.selected).length;
    this.confirmBtn.setText(`Archive selected (${count})`);
    this.confirmBtn.disabled = count === 0;
  }
}

class ConfirmProtectedArchiveModal extends Modal {
  constructor(app, { file, reason, destinationPath, onConfirm }) {
    super(app);
    this.file = file;
    this.reason = reason;
    this.destinationPath = destinationPath;
    this.onConfirm = onConfirm;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Note is protected" });
    contentEl.createEl("p", {
      text: `"${this.file.basename}" is protected from archiving: ${this.reason}.`,
    });
    contentEl.createEl("p", {
      cls: "stnd-archive-preview-path",
      text: `Destination: ${this.destinationPath}`,
    });

    const footer = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());

    const confirmBtn = footer.createEl("button", {
      cls: "mod-warning",
      text: "Archive anyway",
    });
    confirmBtn.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      try {
        await this.onConfirm();
      } finally {
        this.close();
      }
    });
  }

  onClose() {
    this.contentEl.empty();
  }
}

module.exports = {
  PreviewSweepModal,
  ConfirmProtectedArchiveModal,
};
