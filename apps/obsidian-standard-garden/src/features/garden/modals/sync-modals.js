"use strict";

const obsidian_1 = require("obsidian");
const { renderModalHeader } = require("../../../utils/modal.js");

// ─── Sync Progress Modal ──────────────────────────────────────────────────────
// Live feedback for "Sync all published": a progress bar, the current note,
// running ok/fail counts, a rolling error list, and a Cancel button. The sync
// loop polls `.cancelled` to stop early and calls update()/addError()/done().
class SyncProgressModal extends obsidian_1.Modal {
  constructor(app, total, breakdown) {
    super(app);
    this.total = total;
    this.breakdown = breakdown || {}; // { toPublish, toUnpublish, toCreate, skippedIdentical }
    this.cancelled = false;
    this.finished = false;
    this.syncedNotes = [];      // Pushed to remote
    this.pulledNotes = [];      // Pulled from remote
    this.createdNotes = [];     // Created locally
    this.unpublishedNotes = []; // Removed publish status locally
    this.skippedNotes = [];     // Skipped because identical
    this.failedNotes = [];      // Errors (objects with name and detail)
    this.logs = [];             // Chronological event log
    this.startTime = Date.now();
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    contentEl.addClass("stnd-modal");
    titleEl.empty();
    renderModalHeader(contentEl, "Standard Garden: Sync");

    this.statusEl = contentEl.createEl("p", {
      text: `Preparing... 0 / ${this.total}`,
      cls: "stnd-modal-message",
    });

    const track = contentEl.createDiv();
    track.style.cssText =
      "height:8px;border-radius:4px;background:var(--background-modifier-border);overflow:hidden;margin:0.5em 0;";
    this.barEl = track.createDiv();
    this.barEl.style.cssText =
      "height:100%;width:0%;background:var(--interactive-accent);transition:width .15s ease;";

    // ── Ventilation des tâches à venir ──────────────────────────────────────
    const b = this.breakdown;
    const breakdownEl = contentEl.createDiv();
    breakdownEl.style.cssText =
      "display:flex;flex-wrap:wrap;gap:6px;margin:0.5em 0 0.75em;";

    const chip = (label, count, color) => {
      if (!count) return;
      const el = breakdownEl.createEl("span");
      el.style.cssText =
        `display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:12px;` +
        `font-size:var(--font-ui-smaller);background:var(--background-secondary);color:${color};border:1px solid currentColor;opacity:.85;`;
      el.setText(`${label} ${count}`);
    };

    chip("↑ To publish", b.toPublish, "var(--color-green)");
    chip("− To unpublish", b.toUnpublish, "var(--color-orange)");
    chip("↓ To download", b.toCreate, "var(--color-blue)");

    this.currentEl = contentEl.createEl("div", {
      cls: "stnd-modal-detail",
      text: "Checking existing notes...",
    });
    this.currentEl.style.cssText =
      "opacity:.7;font-size:var(--font-ui-smaller);min-height:1.4em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";

    // ── Journal d'activité en direct ─────────────────────────────────────────
    const logHeader = contentEl.createEl("div", {
      text: "Sync log:",
      cls: "stnd-modal-detail",
    });
    logHeader.style.cssText =
      "margin-top: 0.75em; margin-bottom: 0.25em; font-weight: 600; font-size: var(--font-ui-smaller);";

    this.logContainer = contentEl.createDiv();
    this.logContainer.style.cssText =
      "height: 160px; overflow-y: auto; background: var(--background-primary-alt); border: 1px solid var(--background-modifier-border); border-radius: 6px; padding: 6px 10px; font-family: var(--font-monospace); font-size: 11px; line-height: 1.5;";

    this.reconciliationEl = contentEl.createEl("div");
    this.reconciliationEl.style.cssText =
      "margin-top: 0.75em; max-height: 180px; overflow-y: auto; font-size: var(--font-ui-smaller);";

    const btns = contentEl.createEl("div", { cls: "stnd-modal-btns" });

    this.copyBtn = btns.createEl("button", {
      text: "Copier le log",
      cls: "stnd-modal-btn-cancel",
    });
    this.copyBtn.addEventListener("click", () => {
      if (this.logs.length === 0) {
        new obsidian_1.Notice("The log is empty for now.");
        return;
      }
      const text = this.logs
        .map((l) => `[${l.time}] [${l.tag}] ${l.name}${l.detail ? " — " + l.detail : ""}`)
        .join("\n");
      navigator.clipboard.writeText(text);
      new obsidian_1.Notice(`Log copied (${this.logs.length} entries)!`);
    });

    this.actionBtn = btns.createEl("button", { text: "Cancel", cls: "mod-warning" });
    this.actionBtn.addEventListener("click", () => {
      if (this.finished) return this.close();
      this.cancelled = true;
      this.actionBtn.disabled = true;
      this.actionBtn.setText("Cancelling...");
    });
  }

  update({ index, current, synced, pulled, created, unpublished, skipped, failed }) {
    if (!this.barEl) return;
    const pct = this.total ? Math.round((index / this.total) * 100) : 0;
    this.barEl.style.width = pct + "%";

    const activeActions = synced + pulled + created + unpublished;
    this.statusEl.setText(
      `${index} / ${this.total} (${pct}%) — ${activeActions} action(s), ${skipped} unchanged` +
        (failed ? `, ${failed} failed` : ""),
    );
    this.currentEl.setText(current ? `Processing: ${current}` : "");
  }

  recordResult(type, name, detail = "") {
    const time = new Date().toLocaleTimeString();
    let tag = "INFO";
    let color = "var(--text-muted)";
    let textColor = "var(--text-normal)";

    if (type === "synced") {
      this.syncedNotes.push(name);
      tag = "↑ PUBLISHED";
      color = "var(--color-green)";
    } else if (type === "pulled") {
      this.pulledNotes.push(name);
      tag = "↓ DOWNLOADED";
      color = "var(--color-blue)";
    } else if (type === "created") {
      this.createdNotes.push(name);
      tag = "+ CREATED";
      color = "var(--color-blue)";
    } else if (type === "unpublished") {
      this.unpublishedNotes.push(name);
      tag = "− UNPUBLISHED";
      color = "var(--color-orange)";
    } else if (type === "skipped") {
      this.skippedNotes.push(name);
      tag = "○ IDENTIQUE";
      color = "var(--text-faint)";
      textColor = "var(--text-muted)";
    } else if (type === "failed") {
      this.failedNotes.push({ name, detail });
      tag = "✗ FAILED";
      color = "var(--color-red)";
      textColor = "var(--color-red)";
    }

    this.logs.push({ time, tag, type, name, detail });

    if (this.logContainer) {
      const row = this.logContainer.createDiv();
      row.style.cssText =
        "display: flex; gap: 6px; align-items: baseline; word-break: break-all; margin-bottom: 2px;";

      const timeSpan = row.createSpan();
      timeSpan.style.cssText = "color: var(--text-faint); font-size: 10px; flex-shrink: 0;";
      timeSpan.setText(time);

      const tagSpan = row.createSpan();
      tagSpan.style.cssText = `color: ${color}; font-weight: 600; flex-shrink: 0; font-size: 10px;`;
      tagSpan.setText(tag);

      const msgSpan = row.createSpan();
      msgSpan.style.cssText = `color: ${textColor}; flex: 1;`;
      msgSpan.setText(name + (detail ? ` — ${detail}` : ""));

      this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }
  }

  done({ synced, pulled, created, unpublished, skipped, failed, notesOnline, stats }) {
    this.finished = true;
    if (!this.barEl) return;
    const secs = Math.round((Date.now() - this.startTime) / 1000);
    this.barEl.style.width = "100%";
    const verb = this.cancelled ? "Cancelled" : "Finished";
    this.statusEl.setText(
      `Sync ${verb.toLowerCase()} · ${secs}s`,
    );
    this.currentEl.setText("");

    // Rapport de réconciliation
    this.reconciliationEl.empty();

    const summaryHeader = this.reconciliationEl.createEl("h4", {
      text: "Reconciliation report:",
      cls: "stnd-reconciliation-title",
    });
    summaryHeader.style.cssText = "margin: 0 0 0.5em 0;";

    const finalOnlineNotes = notesOnline != null ? notesOnline : (synced + skipped);
    const imagesReused = stats?.imagesReused || 0;
    const imagesUploaded = stats?.imagesUploaded || 0;
    const imagesFailed = stats?.imagesFailed || 0;
    const imagesOnline = imagesReused + imagesUploaded;
    const missingNotes = failed || 0;
    const totalMissing = missingNotes + imagesFailed;

    const imagesInfo = (stats && stats.imagesChecked > 0)
      ? ` + ${imagesOnline} image(s) online${imagesReused > 0 ? ` (${imagesReused} reused)` : ""}`
      : "";

    const summaryCard = this.reconciliationEl.createDiv({
      cls: "stnd-reconciliation-summary",
    });
    summaryCard.style.cssText =
      "padding: 10px 14px; border-radius: 8px; background: var(--background-secondary-alt); border: 1px solid var(--background-modifier-border); margin-bottom: 12px; font-weight: 500; font-size: var(--font-ui-small);";

    if (totalMissing === 0) {
      summaryCard.setText(
        `✓ ${finalOnlineNotes} note(s)${imagesInfo}, 0 missing.`,
      );
    } else {
      const missingDetails = [];
      if (missingNotes > 0) missingDetails.push(`${missingNotes} note(s) missing`);
      if (imagesFailed > 0) missingDetails.push(`${imagesFailed} image(s) not uploaded`);
      summaryCard.setText(
        `⚠ ${finalOnlineNotes} note(s)${imagesInfo}, ${missingDetails.join(", ")}.`,
      );
    }

    const ul = this.reconciliationEl.createEl("ul");
    ul.style.cssText = "list-style-type: none; padding-left: 0; margin: 0;";

    const addList = (notes, title, colorStyle, prefix) => {
      if (notes.length === 0) return;
      const li = ul.createEl("li");
      li.style.cssText = `${colorStyle} font-weight: bold; margin-bottom: 0.25em;`;
      li.setText(`${prefix} ${title} (${notes.length}) :`);
      const subUl = ul.createEl("ul");
      subUl.style.cssText = "padding-left: 1.5em; margin-bottom: 0.5em; list-style-type: circle;";
      for (const n of notes) {
        const text = typeof n === "object" ? `${n.name}${n.detail ? " — " + n.detail : ""}` : n;
        subUl.createEl("li", { text });
      }
    };

    addList(this.syncedNotes, "Sent / updated online", "color: var(--text-success);", "↑");
    addList(this.pulledNotes, "Downloaded / updated locally", "color: var(--text-success);", "↓");
    addList(this.createdNotes, "Created locally", "color: var(--text-success);", "+");
    addList(this.unpublishedNotes, "Unpublished locally (set back to draft)", "color: var(--text-warning);", "-");
    addList(this.skippedNotes, "Already up to date", "color: var(--text-muted);", "○");
    addList(this.failedNotes, "Sync failures", "color: var(--text-error);", "✗");
    if (stats?.failedImages?.length > 0) {
      addList(stats.failedImages, "Images not uploaded", "color: var(--text-error);", "✗");
    }

    this.actionBtn.disabled = false;
    this.actionBtn.setText("Close");
    this.actionBtn.removeClass("mod-warning");
    this.actionBtn.addClass("mod-cta");
  }

  onClose() {
    // Closing the modal (Esc / click-away) before it's done cancels the sync,
    // so work never continues invisibly behind a dismissed dialog.
    if (!this.finished) this.cancelled = true;
    this.contentEl.empty();
  }
}

// ─── Sync Preview Modal ──────────────────────────────────────────────────────
// "Sync all published" changes a lot at once: notes online, notes in the vault.
// This shows what it WOULD do, note by note, before anything is touched. Rows
// are checkboxes; removals from the garden start unchecked so they only happen
// when asked for. `onDone` receives the Set of approved tasks, or null.
class SyncPreviewModal extends obsidian_1.Modal {
  constructor(app, rows, upToDate, onDone) {
    super(app);
    this.rows = rows; // { task, group, detail, danger, checked }
    this.upToDate = upToDate;
    this.onDone = onDone;
    this.answered = false;
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    contentEl.addClass("stnd-modal");
    titleEl.empty();
    renderModalHeader(contentEl, "Standard Garden: Sync preview");

    contentEl.createEl("p", {
      text: "Nothing has been changed yet. Untick what you do not want, then apply.",
      cls: "stnd-modal-message",
    });
    if (this.upToDate) {
      const u = contentEl.createEl("p", { text: `○ ${this.upToDate} note(s) already up to date — not listed.` });
      u.style.cssText = "color:var(--text-muted);font-size:var(--font-ui-small);";
    }

    const GROUPS = [
      ["publish", "↑ Send to the garden (new)", "var(--text-success)"],
      ["update", "↑ Update online copy", "var(--text-success)"],
      ["pull", "↓ Overwrite the note in your vault with the online copy", "var(--text-warning)"],
      ["create", "+ Download as new notes in your vault", "var(--text-success)"],
      ["local", "✎ Change your vault note only (set back to draft)", "var(--text-warning)"],
      ["remove", "✗ Remove from the garden (deletes the online page)", "var(--text-error)"],
    ];

    this.countEl = null;
    const scroll = contentEl.createDiv();
    scroll.style.cssText = "max-height:50vh;overflow:auto;margin:0.5em 0;";

    for (const [key, label, color] of GROUPS) {
      const rows = this.rows.filter((r) => r.group === key);
      if (!rows.length) continue;
      const head = scroll.createDiv();
      head.style.cssText = `display:flex;justify-content:space-between;align-items:center;margin:0.9em 0 0.25em;color:${color};font-weight:600;`;
      head.createSpan({ text: `${label} (${rows.length})` });
      const toggle = head.createEl("a", { text: "all / none" });
      toggle.style.cssText = "font-weight:400;font-size:var(--font-ui-smaller);cursor:pointer;";
      const boxes = [];
      for (const r of rows) {
        const line = scroll.createEl("label");
        line.style.cssText = "display:flex;gap:8px;align-items:baseline;padding:2px 0;cursor:pointer;";
        const cb = line.createEl("input", { type: "checkbox" });
        cb.checked = r.checked;
        cb.addEventListener("change", () => {
          r.checked = cb.checked;
          this.refreshCount();
        });
        boxes.push({ cb, r });
        line.createSpan({ text: r.task.name });
        if (r.detail) {
          const d = line.createSpan({ text: ` — ${r.detail}` });
          d.style.cssText = "color:var(--text-muted);font-size:var(--font-ui-smaller);";
        }
      }
      toggle.addEventListener("click", () => {
        const allOn = boxes.every((b) => b.cb.checked);
        for (const b of boxes) {
          b.cb.checked = !allOn;
          b.r.checked = !allOn;
        }
        this.refreshCount();
      });
    }

    const footer = contentEl.createDiv();
    footer.style.cssText = "display:flex;justify-content:flex-end;gap:8px;margin-top:0.75em;";
    const cancel = footer.createEl("button", { text: "Cancel" });
    cancel.addEventListener("click", () => this.finish(null));
    this.applyBtn = footer.createEl("button", { cls: "mod-cta" });
    this.applyBtn.addEventListener("click", () => {
      this.finish(new Set(this.rows.filter((r) => r.checked).map((r) => r.task)));
    });
    this.refreshCount();
  }

  refreshCount() {
    const n = this.rows.filter((r) => r.checked).length;
    this.applyBtn.setText(n ? `Apply ${n} action${n > 1 ? "s" : ""}` : "Nothing selected");
    this.applyBtn.disabled = n === 0;
  }

  finish(result) {
    if (this.answered) return;
    this.answered = true;
    this.onDone(result);
    this.close();
  }

  onClose() {
    if (!this.answered) {
      this.answered = true;
      this.onDone(null);
    }
    this.contentEl.empty();
  }
}

// ─── Prune Unpublished Notes Modal ──────────────────────────────────────────
class PruneUnpublishedModal extends obsidian_1.Modal {
  constructor(app, gardenFeature, itemsToPrune) {
    super(app);
    this.garden = gardenFeature;
    this.items = itemsToPrune; // Array of { slug, title, file, reason }
    this.cancelled = false;
    this.inProgress = false;
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    contentEl.addClass("stnd-modal");
    titleEl.empty();
    renderModalHeader(contentEl, "Standard Garden: Clean up notes");

    contentEl.createEl("p", {
      text: `The following ${this.items.length} note(s) are still online in your garden or carry stale publishing metadata, but are no longer public locally:`,
      cls: "stnd-modal-detail",
    });

    const listContainer = contentEl.createDiv();
    listContainer.style.cssText =
      "max-height: 220px; overflow-y: auto; border: 1px solid var(--background-modifier-border); border-radius: 6px; padding: 8px 12px; margin: 12px 0; background: var(--background-primary-alt);";

    const ul = listContainer.createEl("ul");
    ul.style.cssText = "list-style-type: none; padding: 0; margin: 0;";

    for (const item of this.items) {
      const li = ul.createEl("li");
      li.style.cssText =
        "display: flex; justify-content: space-between; align-items: center; padding: 4px 0; border-bottom: 1px solid var(--background-modifier-border-focus); font-size: var(--font-ui-smaller);";

      const nameSpan = li.createEl("span", {
        text: item.title,
      });
      nameSpan.style.cssText =
        "font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 68%;";

      let label = "Local draft";
      if (item.reason === "orphan") label = "Orphaned online";
      else if (item.reason === "stale_local") label = "Stale local link";

      const reasonSpan = li.createEl("span", {
        text: label,
      });
      reasonSpan.style.cssText =
        "color: var(--text-warning); font-size: 11px; padding: 2px 6px; border-radius: 4px; background: var(--background-modifier-hover); flex-shrink: 0;";
    }

    // Progress bar container (hidden initially)
    this.progressContainer = contentEl.createDiv();
    this.progressContainer.style.display = "none";
    this.progressContainer.style.margin = "12px 0";

    const track = this.progressContainer.createDiv();
    track.style.cssText =
      "height: 8px; border-radius: 4px; background: var(--background-modifier-border); overflow: hidden;";
    this.barEl = track.createDiv();
    this.barEl.style.cssText =
      "height: 100%; width: 0%; background: var(--interactive-accent); transition: width .15s ease;";

    this.progressText = this.progressContainer.createEl("div", {
      cls: "stnd-modal-detail",
      text: "Processing...",
    });
    this.progressText.style.cssText = "margin-top: 6px; font-size: var(--font-ui-smaller);";

    const btns = contentEl.createEl("div", { cls: "stnd-modal-btns" });
    this.cancelBtn = btns.createEl("button", {
      text: "Cancel",
      cls: "stnd-modal-btn-cancel",
    });
    this.cancelBtn.addEventListener("click", () => {
      this.close();
    });

    this.confirmBtn = btns.createEl("button", {
      text: `Remove from garden (${this.items.length})`,
      cls: "mod-warning",
    });
    this.confirmBtn.addEventListener("click", async () => {
      await this.runPrune();
    });
  }

  async runPrune() {
    this.inProgress = true;
    this.confirmBtn.disabled = true;
    this.cancelBtn.disabled = true;
    this.confirmBtn.setText("Cleaning up...");
    this.progressContainer.style.display = "block";

    let deleted = 0;
    let failed = 0;
    const total = this.items.length;

    for (let i = 0; i < total; i++) {
      if (this.cancelled) break;
      const item = this.items[i];
      const pct = Math.round(((i + 1) / total) * 100);
      this.barEl.style.width = pct + "%";
      this.progressText.setText(`${i + 1} / ${total} : ${item.title}`);

      try {
        const ok = await this.garden.unpublishNote(item.file, item.slug);
        if (ok) {
          deleted++;
        } else {
          failed++;
        }
      } catch (e) {
        failed++;
      }
    }

    this.progressText.setText(
      `Done: ${deleted} note(s) cleaned up${failed > 0 ? `, ${failed} failed` : ""}.`
    );
    this.confirmBtn.style.display = "none";
    this.cancelBtn.disabled = false;
    this.cancelBtn.setText("Close");
    this.cancelBtn.removeClass("stnd-modal-btn-cancel");
    this.cancelBtn.addClass("mod-cta");
    new obsidian_1.Notice(
      `Standard: ${deleted} note(s) unpublished from your garden.`
    );
  }

  onClose() {
    this.cancelled = true;
    this.contentEl.empty();
  }
}

module.exports = {
  SyncProgressModal,
  SyncPreviewModal,
  PruneUnpublishedModal,
};
