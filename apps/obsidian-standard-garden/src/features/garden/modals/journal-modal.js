"use strict";

const obsidian_1 = require("obsidian");
const { renderModalHeader } = require("../../../utils/modal.js");

// ─── Sync journal viewer ──────────────────────────────────────────────────────
// What the garden did and refused, newest first. Read-only: the file itself
// lives in the plugin folder.

class SyncJournalModal extends obsidian_1.Modal {
  constructor(app, journal) {
    super(app);
    this.journal = journal;
  }

  async onOpen() {
    const { contentEl } = this;
    contentEl.addClass("stnd-modal");
    renderModalHeader(contentEl, "Sync journal");

    const lines = (await this.journal.tail(300)).reverse();
    if (lines.length === 0) {
      contentEl.createEl("p", { text: "Nothing recorded yet. The garden writes here each time it publishes, refuses or fails." });
    } else {
      const box = contentEl.createEl("pre");
      box.style.cssText = "max-height: 50vh; overflow: auto; font-size: var(--font-ui-smaller); white-space: pre-wrap; user-select: text;";
      box.setText(lines.map((l) => l.split("\t").filter((x, i) => i < 3 || x).join("  ")).join("\n"));
    }

    const btns = contentEl.createEl("div", { cls: "stnd-modal-btns" });
    const copy = btns.createEl("button", { text: "Copy" });
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(lines.join("\n"));
      new obsidian_1.Notice("Sync journal copied.");
    });
    btns.createEl("button", { text: "Close", cls: "mod-cta" }).addEventListener("click", () => this.close());
  }

  onClose() {
    this.contentEl.empty();
  }
}

module.exports = { SyncJournalModal };
