"use strict";

class ActivityTracker {
  constructor(app, plugin, options = {}) {
    this.app = app;
    this.plugin = plugin;
    this.saveDelayMs = typeof options.saveDelayMs === "number" ? options.saveDelayMs : 2000;
    this.inFlight = new Set();
    this.saveTimer = null;
    this.dirty = false;
  }

  load() {
    if (this.app?.workspace?.on) {
      this.plugin.registerEvent(
        this.app.workspace.on("file-open", (file) => {
          if (file && file.path) this.recordOpen(file.path);
        }),
      );
    }
    if (this.app?.vault?.on) {
      this.plugin.registerEvent(
        this.app.vault.on("rename", (file, oldPath) => {
          if (file && file.path && oldPath) this.handleRename(oldPath, file.path);
        }),
      );
      this.plugin.registerEvent(
        this.app.vault.on("delete", (file) => {
          if (file && file.path) this.handleDelete(file.path);
        }),
      );
    }
  }

  async unload() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.dirty) {
      this.dirty = false;
      await this.plugin.savePluginData();
    }
  }

  markInFlight(filePath) {
    if (filePath) this.inFlight.add(filePath);
  }

  unmarkInFlight(filePath) {
    if (filePath) this.inFlight.delete(filePath);
  }

  isInFlight(filePath) {
    return this.inFlight.has(filePath);
  }

  getEntry(filePath) {
    return this.plugin.data.activity[filePath];
  }

  recordOpen(filePath, nowMs = Date.now()) {
    if (typeof filePath !== "string" || !filePath.toLowerCase().endsWith(".md")) return;
    if (this.isInFlight(filePath)) return;
    this.plugin.data.activity[filePath] = { lastOpened: nowMs };
    this.scheduleSave();
  }

  handleRename(oldPath, newPath) {
    if (this.isInFlight(oldPath) || this.isInFlight(newPath)) return;
    const entry = this.plugin.data.activity[oldPath];
    if (!entry) return;
    delete this.plugin.data.activity[oldPath];
    this.plugin.data.activity[newPath] = entry;
    this.scheduleSave();
  }

  handleDelete(filePath) {
    if (this.isInFlight(filePath)) return;
    if (!(filePath in this.plugin.data.activity)) return;
    delete this.plugin.data.activity[filePath];
    this.scheduleSave();
  }

  scheduleSave() {
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      if (!this.dirty) return;
      this.dirty = false;
      Promise.resolve(this.plugin.savePluginData()).catch(() => {});
    }, this.saveDelayMs);
  }
}

module.exports = { ActivityTracker };
