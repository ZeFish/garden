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

    // null = the server could not be asked: say so rather than show a guess.
    const onlineNotesText = notesOnline != null ? `${notesOnline} note(s)` : "online count unavailable";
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
        `✓ ${onlineNotesText}${imagesInfo}, 0 missing.`,
      );
    } else {
      const missingDetails = [];
      if (missingNotes > 0) missingDetails.push(`${missingNotes} note(s) missing`);
      if (imagesFailed > 0) missingDetails.push(`${imagesFailed} image(s) not uploaded`);
      summaryCard.setText(
        `⚠ ${onlineNotesText}${imagesInfo}, ${missingDetails.join(", ")}.`,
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
  constructor(app, rows, upToDate, onDone, problems = []) {
    super(app);
    this.rows = rows; // { task, group, detail, danger, checked }
    this.upToDate = upToDate;
    this.problems = problems; // { name, reason }: notes the engine will not touch and the person must look at
    this.onDone = onDone;
    this.answered = false;
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    contentEl.addClass("stnd-modal");
    titleEl.empty();
    renderModalHeader(contentEl, "Standard Garden: Sync preview");

    contentEl.createEl("p", {
      text: "Nothing has been changed yet. Untick anything you want to skip, then apply.",
      cls: "stnd-modal-message",
    });
    if (this.upToDate) {
      const u = contentEl.createEl("p", {
        text: `○ ${this.upToDate} note(s) already up to date — not listed.`,
      });
      u.style.cssText = "color:var(--text-muted);font-size:var(--font-ui-small);margin-top:0;";
    }

    if (this.problems.length) {
      const box = contentEl.createDiv({ cls: "stnd-modal-message" });
      box.style.cssText = "border-left:3px solid var(--text-error);padding:4px 10px;margin:8px 0;";
      box.createEl("strong", { text: `${this.problems.length} note(s) need you — not touched` });
      for (const pr of this.problems) {
        const line = box.createEl("div", { text: `${pr.name}: ${pr.reason}` });
        line.style.cssText = "color:var(--text-muted);font-size:var(--font-ui-small);";
      }
    }

    const GROUPS = [
      {
        key: "publish",
        label: "New to publish",
        icon: "stnd-garden-queued",
        color: "var(--stnd-status-pending)",
        actionLabel: "Publish",
      },
      {
        key: "update",
        label: "Modified locally — update online",
        icon: "stnd-garden-changed",
        color: "var(--stnd-status-modified)",
        actionLabel: "Update",
      },
      {
        key: "pull",
        label: "Newer online — pull to vault",
        icon: "stnd-garden-outdated",
        color: "var(--stnd-status-outdated)",
        actionLabel: "Pull",
      },
      {
        key: "create",
        label: "Online only — download to vault",
        icon: "stnd-garden-outdated",
        color: "var(--stnd-status-outdated)",
        actionLabel: "Download",
      },
      {
        key: "local",
        label: "Deleted online — set back to draft",
        icon: "stnd-garden-unpublished",
        color: "var(--stnd-status-desynced)",
        actionLabel: "Set draft",
      },
      {
        key: "remove",
        label: "Draft locally — remove from garden",
        icon: "stnd-garden-unpublished",
        color: "var(--stnd-status-desynced)",
        actionLabel: "Remove",
      },
    ];

    this.countEl = null;
    const scroll = contentEl.createDiv();
    scroll.style.cssText = "max-height:52vh;overflow-y:auto;margin:0.5em 0;padding-right:2px;";

    for (const grp of GROUPS) {
      const rows = this.rows.filter((r) => r.group === grp.key);
      if (!rows.length) continue;

      const head = scroll.createDiv();
      head.style.cssText =
        "display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;";

      const headLeft = head.createDiv();
      headLeft.style.cssText = "display:inline-flex;align-items:center;gap:7px;font-weight:600;font-size:var(--font-ui-small);";

      const iconWrap = headLeft.createSpan();
      iconWrap.style.cssText = `display:inline-flex;align-items:center;color:${grp.color};`;
      obsidian_1.setIcon(iconWrap, grp.icon);
      const svg = iconWrap.querySelector("svg");
      if (svg) {
        svg.style.width = "14px";
        svg.style.height = "14px";
      }

      const titleSpan = headLeft.createSpan({ text: `${grp.label} (${rows.length})` });
      titleSpan.style.color = "var(--text-normal)";

      const toggle = head.createEl("a", { text: "all / none" });
      toggle.style.cssText = "font-weight:400;font-size:var(--font-ui-smaller);color:var(--text-muted);cursor:pointer;";

      const table = scroll.createDiv();
      table.style.cssText =
        "border:1px solid var(--divider-color, var(--background-modifier-border));border-radius:6px;overflow:hidden;";

      const boxes = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const line = table.createEl("label");
        line.style.cssText =
          "display:grid;grid-template-columns:18px minmax(0,1fr) auto;align-items:center;gap:10px;padding:6px 10px;cursor:pointer;" +
          (i < rows.length - 1
            ? "border-bottom:1px solid var(--divider-color, var(--background-modifier-border));"
            : "");

        const cb = line.createEl("input", { type: "checkbox" });
        cb.style.margin = "0";
        cb.checked = r.checked;
        cb.addEventListener("change", () => {
          r.checked = cb.checked;
          this.refreshCount();
        });
        boxes.push({ cb, r });

        const noteCol = line.createDiv();
        noteCol.style.cssText = "display:flex;flex-direction:column;min-width:0;";
        const titleElRow = noteCol.createSpan({ text: r.task.name });
        titleElRow.style.cssText =
          "font-size:var(--font-ui-small);font-weight:500;color:var(--text-normal);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

        const slugText = r.task.slug === "~root" ? "/" : `/${String(r.task.slug || "").replace(/^\/+/, "")}`;
        const subEl = noteCol.createSpan({ text: slugText });
        subEl.style.cssText =
          "font-size:11px;color:var(--text-faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

        let noteDetail = grp.actionLabel;
        if (r.detail && r.detail.includes("deleted online")) {
          noteDetail = "deleted online";
        } else if (r.detail && r.detail.includes("draft here")) {
          noteDetail = "draft here";
        }
        const actionTag = line.createSpan({ text: noteDetail });
        actionTag.style.cssText =
          `font-size:11px;color:${grp.color};white-space:nowrap;flex-shrink:0;`;
      }

      toggle.addEventListener("click", (e) => {
        e.preventDefault();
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

// ─── Remote-Only Notes Modal (Download or Remove Online) ───────────────────
// Shows online notes that have no matching file in this vault, letting the
// author inspect each note (and open it online) and choose whether to download
// it into the vault, remove it from standard.garden, or skip it.
class RemoteOnlyNotesModal extends obsidian_1.Modal {
  constructor(app, garden, remoteOnly, matchedCount, onDone) {
    super(app);
    this.garden = garden;
    this.remoteOnly = remoteOnly || [];
    this.matchedCount = matchedCount || 0;
    this.onDone = onDone;
    this.answered = false;
    this.actions = new Map();
    for (const note of this.remoteOnly) {
      this.actions.set(note.slug, "download");
    }
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    contentEl.addClass("stnd-modal");
    titleEl.empty();
    renderModalHeader(contentEl, "Standard Garden: Online notes");

    if (this.remoteOnly.length === 0) {
      contentEl.createEl("p", {
        text:
          this.matchedCount > 0
            ? `All ${this.matchedCount} online note(s) are already in this vault (metadata synced).`
            : "There are no online notes in your garden yet.",
        cls: "stnd-modal-detail",
      });
      const footer = contentEl.createEl("div", { cls: "stnd-modal-btns" });
      const closeBtn = footer.createEl("button", { text: "Close", cls: "mod-cta" });
      closeBtn.addEventListener("click", () => this.finish(null));
      return;
    }

    contentEl.createEl("p", {
      text: `${this.remoteOnly.length} note(s) exist in your garden but not in this vault. Choose an action for each note — nothing has been changed yet.`,
      cls: "stnd-modal-detail",
    });

    const selects = [];

    if (this.remoteOnly.length > 1) {
      const bulkBar = contentEl.createDiv();
      bulkBar.style.cssText =
        "display:flex;align-items:center;gap:10px;margin:0 0 8px;font-size:var(--font-ui-smaller);color:var(--text-muted);";
      bulkBar.createSpan({ text: "Set all:" });

      const addBulkLink = (label, action) => {
        const a = bulkBar.createEl("a", { text: label });
        a.style.cursor = "pointer";
        a.addEventListener("click", (e) => {
          e.preventDefault();
          for (const { note, select } of selects) {
            this.actions.set(note.slug, action);
            select.value = action;
          }
          this.refreshFooter();
        });
      };

      addBulkLink("Download", "download");
      bulkBar.createSpan({ text: "·" });
      addBulkLink("Delete online", "delete");
      bulkBar.createSpan({ text: "·" });
      addBulkLink("Skip", "skip");
    }

    const listEl = contentEl.createDiv();
    listEl.style.cssText =
      "max-height:50vh;overflow-y:auto;border:1px solid var(--divider-color, var(--background-modifier-border));border-radius:6px;margin-bottom:10px;";

    for (let i = 0; i < this.remoteOnly.length; i++) {
      const note = this.remoteOnly[i];
      const row = listEl.createDiv();
      row.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;" +
        (i < this.remoteOnly.length - 1
          ? "border-bottom:1px solid var(--divider-color, var(--background-modifier-border));"
          : "");

      const info = row.createDiv();
      info.style.cssText = "display:flex;flex-direction:column;min-width:0;gap:2px;";

      const titleLink = info.createEl("a", {
        text: note.title || note.slug,
      });
      titleLink.style.cssText =
        "font-weight:var(--font-medium, 500);font-size:var(--font-ui-small);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;";
      const liveUrl = this.garden.buildLiveUrlForSlug(note.slug === "~root" ? "" : note.slug);
      titleLink.title = `Open ${liveUrl}`;
      titleLink.addEventListener("click", (e) => {
        e.preventDefault();
        this.garden._openExternal(liveUrl);
      });

      const metaParts = [`/${note.slug}`];
      if (note.visibility) metaParts.push(note.visibility);
      if (note.updated_at) {
        metaParts.push(
          new Date(note.updated_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        );
      }
      const meta = info.createSpan({ text: metaParts.join(" · ") });
      meta.style.cssText =
        "font-size:var(--font-ui-smaller);color:var(--text-faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

      const select = row.createEl("select", { cls: "dropdown" });
      select.style.cssText = "flex-shrink:0;font-size:var(--font-ui-smaller);";
      select.createEl("option", { value: "download", text: "Download to vault" });
      select.createEl("option", { value: "delete", text: "Delete online" });
      select.createEl("option", { value: "skip", text: "Skip" });
      select.value = this.actions.get(note.slug) || "download";

      select.addEventListener("change", () => {
        this.actions.set(note.slug, select.value);
        this.refreshFooter();
      });

      selects.push({ note, select });
    }

    this.warningEl = contentEl.createEl("p", {
      text: "Notes marked \"Delete online\" will be permanently removed from standard.garden.",
      cls: "stnd-modal-detail",
    });
    this.warningEl.style.cssText =
      "color:var(--text-warning);font-size:var(--font-ui-smaller);margin:0 0 8px;display:none;";

    const footer = contentEl.createEl("div", { cls: "stnd-modal-btns" });
    const cancelBtn = footer.createEl("button", {
      text: "Cancel",
      cls: "stnd-modal-btn-cancel",
    });
    cancelBtn.addEventListener("click", () => this.finish(null));

    this.applyBtn = footer.createEl("button", { cls: "mod-cta" });
    this.applyBtn.addEventListener("click", () => {
      const toDownload = this.remoteOnly.filter(
        (n) => this.actions.get(n.slug) === "download",
      );
      const toDelete = this.remoteOnly.filter(
        (n) => this.actions.get(n.slug) === "delete",
      );
      this.finish({ toDownload, toDelete });
    });

    this.refreshFooter();
  }

  refreshFooter() {
    let dl = 0;
    let del = 0;
    for (const action of this.actions.values()) {
      if (action === "download") dl++;
      else if (action === "delete") del++;
    }

    const parts = [];
    if (dl > 0) parts.push(`Download ${dl}`);
    if (del > 0) parts.push(`Delete ${del} online`);

    this.applyBtn.setText(parts.length > 0 ? parts.join(" · ") : "Nothing selected");
    this.applyBtn.disabled = parts.length === 0;
    this.warningEl.style.display = del > 0 ? "block" : "none";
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

module.exports = {
  SyncProgressModal,
  SyncPreviewModal,
  PruneUnpublishedModal,
  RemoteOnlyNotesModal,
};
