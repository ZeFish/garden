"use strict";

const {
  MAX_HISTORY_ENTRIES,
  MAX_SWEEP_INTERVAL_HOURS,
  normalizeFolderPath,
} = require("../../settings-schema.js");
const {
  formatLocalIsoDate,
  getArchivedStatus,
  findMatchingRule,
  findImmunity,
  evaluateNote,
  renderDestinationPath,
  resolveCollisionFreePath,
  resolveWakeDestination,
  applyArchiveFrontmatter,
  clearArchiveFrontmatter,
} = require("../engine/evaluator.js");

const STARTUP_SWEEP_DELAY_MS = 15_000;
const HOUR_MS = 3_600_000;

class ArchiveService {
  constructor(app, plugin, activityTracker, options = {}) {
    this.app = app;
    this.plugin = plugin;
    this.activityTracker = activityTracker;
    this.notify = typeof options.notify === "function" ? options.notify : () => {};
    this.autoWakeDebounceMs =
      typeof options.autoWakeDebounceMs === "number" ? options.autoWakeDebounceMs : 2000;
    this.startupTimer = null;
    this.intervalTimer = null;
    this.wakeTimers = new Map();
    this.isSweeping = false;
  }

  load() {
    if (this.app?.workspace?.onLayoutReady) {
      this.app.workspace.onLayoutReady(() => this.rescheduleAutoSweep());
    }
    if (this.app?.vault?.on) {
      this.plugin.registerEvent(
        this.app.vault.on("modify", (file) => {
          this.handleModifyForAutoWake(file);
        }),
      );
    }
  }

  unload() {
    this.clearTimers();
    for (const timer of this.wakeTimers.values()) clearTimeout(timer);
    this.wakeTimers.clear();
  }

  clearTimers() {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
  }

  rescheduleAutoSweep() {
    this.clearTimers();
    const { autoArchive, sweepIntervalHours } = this.plugin.data.settings;
    if (!autoArchive) return;

    this.startupTimer = setTimeout(() => {
      this.startupTimer = null;
      this.runSweep({ silentWhenEmpty: true }).catch(() => {});
    }, STARTUP_SWEEP_DELAY_MS);

    const safeHours = Math.min(
      Math.max(1, sweepIntervalHours || 6),
      MAX_SWEEP_INTERVAL_HOURS,
    );
    const intervalMs = safeHours * HOUR_MS;
    this.intervalTimer = setInterval(() => {
      this.runSweep({ silentWhenEmpty: true }).catch(() => {});
    }, intervalMs);
  }

  cancelPendingAutoWake(filePath) {
    const existing = this.wakeTimers.get(filePath);
    if (existing) {
      clearTimeout(existing);
      this.wakeTimers.delete(filePath);
    }
  }

  handleModifyForAutoWake(file) {
    if (!this.plugin.data.settings.autoWakeOnEdit) return;
    if (!file || !file.path || file.extension !== "md") return;
    if (this.activityTracker.isInFlight(file.path)) return;

    const scheduledPath = file.path;
    const cache = this.app.metadataCache.getFileCache(file);
    const status = getArchivedStatus({
      filePath: scheduledPath,
      frontmatter: cache?.frontmatter,
      archiveRoot: this.plugin.data.settings.archiveRoot,
    });
    if (!status.inArchiveRoot) return;

    this.cancelPendingAutoWake(scheduledPath);
    const timer = setTimeout(() => {
      this.wakeTimers.delete(scheduledPath);
      if (this.activityTracker.isInFlight(scheduledPath) || this.activityTracker.isInFlight(file.path)) {
        return;
      }
      const latestCache = this.app.metadataCache.getFileCache(file);
      const latestStatus = getArchivedStatus({
        filePath: file.path,
        frontmatter: latestCache?.frontmatter,
        archiveRoot: this.plugin.data.settings.archiveRoot,
      });
      if (!latestStatus.inArchiveRoot) return;
      this.wakeFile(file).catch(() => {});
    }, this.autoWakeDebounceMs);
    this.wakeTimers.set(scheduledPath, timer);
  }

  getOpenFilePaths() {
    const openPaths = new Set();
    if (typeof this.app?.workspace?.iterateAllLeaves === "function") {
      this.app.workspace.iterateAllLeaves((leaf) => {
        const file = leaf?.view?.file;
        if (file && file.path) openPaths.add(file.path);
      });
    }
    return openPaths;
  }

  buildNoteDescriptor(file, openPaths = new Set()) {
    const cache = this.app.metadataCache.getFileCache(file);
    const frontmatter = cache?.frontmatter || null;
    const inlineTags = Array.isArray(cache?.tags)
      ? cache.tags.map((t) => (typeof t === "string" ? t : t.tag)).filter(Boolean)
      : [];
    const folder = normalizeFolderPath(file.parent?.path || "");
    const entry = this.activityTracker.getEntry(file.path);

    return {
      path: file.path,
      basename: file.basename,
      extension: file.extension || "md",
      folder,
      mtime: file.stat?.mtime || 0,
      lastOpened: entry?.lastOpened,
      isOpenInWorkspace: openPaths.has(file.path),
      frontmatter,
      allTags: inlineTags,
    };
  }

  collectCandidates(nowMs = Date.now()) {
    const settings = this.plugin.data.settings;
    const openPaths = this.getOpenFilePaths();
    const candidates = [];

    for (const file of this.app.vault.getMarkdownFiles()) {
      const descriptor = this.buildNoteDescriptor(file, openPaths);
      const evaluation = evaluateNote(descriptor, settings, nowMs);
      if (evaluation.eligible) {
        candidates.push({
          file,
          rule: evaluation.rule,
          reason: evaluation.reason,
          inactiveDays: evaluation.inactiveDays,
          thresholdDays: evaluation.thresholdDays,
          destinationPath: evaluation.destinationPath,
        });
      }
    }

    candidates.sort((a, b) => b.inactiveDays - a.inactiveDays || a.file.path.localeCompare(b.file.path));
    return candidates;
  }

  checkManualArchive(file, nowMs = Date.now()) {
    const settings = this.plugin.data.settings;
    const descriptor = this.buildNoteDescriptor(file, new Set());
    const status = getArchivedStatus({
      filePath: file.path,
      frontmatter: descriptor.frontmatter,
      archiveRoot: settings.archiveRoot,
    });
    const immunity = findImmunity(descriptor, settings);
    const rule = findMatchingRule(descriptor, settings.rules);
    const destinationPath = renderDestinationPath({
      template: (rule && rule.destination) || settings.defaultTemplate,
      archiveRoot: settings.archiveRoot,
      folder: descriptor.folder,
      filename: file.name || `${file.basename}.${file.extension || "md"}`,
      date: new Date(nowMs),
    });

    return {
      alreadyArchived: status.isArchived,
      immunity,
      destinationPath,
      rule,
    };
  }

  async ensureParentFolder(filePath) {
    const slash = filePath.lastIndexOf("/");
    if (slash <= 0) return;
    const folderPath = filePath.slice(0, slash);
    const parts = folderPath.split("/").filter(Boolean);
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(current)) {
        try {
          await this.app.vault.createFolder(current);
        } catch (err) {
          if (!String(err?.message || err).toLowerCase().includes("already exists")) {
            throw err;
          }
        }
      }
    }
  }

  recordHistory(entry) {
    this.plugin.data.history.push(entry);
    if (this.plugin.data.history.length > MAX_HISTORY_ENTRIES) {
      this.plugin.data.history = this.plugin.data.history.slice(-MAX_HISTORY_ENTRIES);
    }
  }

  async archiveFile(file, options = {}) {
    const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
    const date = new Date(nowMs);
    const isoDate = formatLocalIsoDate(date);
    const settings = this.plugin.data.settings;
    const oldPath = file.path;
    const cache = this.app.metadataCache.getFileCache(file);
    const currentStatus = getArchivedStatus({
      filePath: oldPath,
      frontmatter: cache?.frontmatter,
      archiveRoot: settings.archiveRoot,
    });
    if (currentStatus.isArchived) {
      throw new Error("Note is already archived");
    }
    const originalFolder = normalizeFolderPath(file.parent?.path || "");
    const filename = file.name || `${file.basename}.${file.extension || "md"}`;

    const rawDest =
      options.destinationPath ||
      renderDestinationPath({
        template: settings.defaultTemplate,
        archiveRoot: settings.archiveRoot,
        folder: originalFolder,
        filename,
        date,
      });

    const destPath = resolveCollisionFreePath(
      rawDest,
      (candidate) => Boolean(this.app.vault.getAbstractFileByPath(candidate)),
      isoDate,
    );

    this.activityTracker.markInFlight(oldPath);
    this.activityTracker.markInFlight(destPath);
    try {
      await this.ensureParentFolder(destPath);
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        applyArchiveFrontmatter(fm, { archivedAt: isoDate, archivedFrom: originalFolder });
      });
      await this.app.fileManager.renameFile(file, destPath);
      delete this.plugin.data.activity[oldPath];
      this.recordHistory({
        type: "archive",
        at: nowMs,
        from: oldPath,
        to: destPath,
        ruleId: options.ruleId ?? null,
      });
      await this.plugin.savePluginData();
      return { from: oldPath, to: destPath };
    } finally {
      this.activityTracker.unmarkInFlight(oldPath);
      this.activityTracker.unmarkInFlight(destPath);
    }
  }

  async wakeFile(file, options = {}) {
    const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
    const isoDate = formatLocalIsoDate(new Date(nowMs));
    const settings = this.plugin.data.settings;
    const oldPath = file.path;
    this.cancelPendingAutoWake(oldPath);
    const filename = file.name || `${file.basename}.${file.extension || "md"}`;
    const cache = this.app.metadataCache.getFileCache(file);

    const { shouldMove, targetPath } = resolveWakeDestination({
      filePath: oldPath,
      filename,
      frontmatter: cache?.frontmatter,
      archiveRoot: settings.archiveRoot,
      existsFn: (candidate) => Boolean(this.app.vault.getAbstractFileByPath(candidate)),
      isoDate,
    });

    this.activityTracker.markInFlight(oldPath);
    this.activityTracker.markInFlight(targetPath);
    try {
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        clearArchiveFrontmatter(fm);
      });
      if (shouldMove && targetPath !== oldPath) {
        await this.ensureParentFolder(targetPath);
        await this.app.fileManager.renameFile(file, targetPath);
      }
      delete this.plugin.data.activity[oldPath];
      this.plugin.data.activity[targetPath] = { lastOpened: nowMs };
      this.recordHistory({
        type: "wake",
        at: nowMs,
        from: oldPath,
        to: targetPath,
      });
      await this.plugin.savePluginData();
      return { moved: shouldMove && targetPath !== oldPath, from: oldPath, to: targetPath };
    } finally {
      this.activityTracker.unmarkInFlight(oldPath);
      this.activityTracker.unmarkInFlight(targetPath);
    }
  }

  async protectFile(file) {
    this.activityTracker.markInFlight(file.path);
    try {
      await this.app.fileManager.processFrontMatter(file, (fm) => {
        fm.archive = "never";
      });
    } finally {
      this.activityTracker.unmarkInFlight(file.path);
    }
  }

  async runSweep(options = {}) {
    if (this.isSweeping) {
      return { archived: [], failed: [] };
    }
    this.isSweeping = true;
    try {
      const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
      const settings = this.plugin.data.settings;
      const items = Array.isArray(options.files)
        ? options.files
        : this.collectCandidates(nowMs).map((c) => ({
            file: c.file,
            destinationPath: c.destinationPath,
            ruleId: c.rule ? c.rule.id : null,
          }));

      const archived = [];
      const failed = [];

      for (const item of items) {
        if (!item?.file?.path || this.activityTracker.isInFlight(item.file.path)) continue;
        const cache = this.app.metadataCache.getFileCache(item.file);
        const status = getArchivedStatus({
          filePath: item.file.path,
          frontmatter: cache?.frontmatter,
          archiveRoot: settings.archiveRoot,
        });
        if (status.isArchived) continue;

        try {
          const res = await this.archiveFile(item.file, {
            destinationPath: item.destinationPath,
            ruleId: item.ruleId ?? null,
            nowMs,
          });
          archived.push(res);
        } catch (err) {
          failed.push({ path: item.file?.path || "unknown", error: err });
        }
      }

      if (archived.length > 0 || (!options.silentWhenEmpty && failed.length === 0)) {
        const label =
          archived.length === 0
            ? "Standard Archive: No notes eligible for archiving."
            : archived.length === 1
              ? "Standard Archive: Archived 1 inactive note."
              : `Standard Archive: Archived ${archived.length} inactive notes.`;
        this.notify(failed.length > 0 ? `${label} (${failed.length} failed)` : label);
      } else if (failed.length > 0) {
        this.notify(`Standard Archive: Failed to archive ${failed.length} note(s).`);
      }

      return { archived, failed };
    } finally {
      this.isSweeping = false;
    }
  }
}

module.exports = { ArchiveService };
