"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// src/settings-schema.js
var require_settings_schema = __commonJS({
  "src/settings-schema.js"(exports2, module2) {
    "use strict";
    var MAX_HISTORY_ENTRIES = 500;
    var MAX_SWEEP_INTERVAL_HOURS = 596;
    var DEFAULT_SETTINGS = Object.freeze({
      autoArchive: false,
      sweepIntervalHours: 6,
      archiveRoot: "Archive",
      defaultTemplate: "{root}/{YYYY}/{folder}",
      autoWakeOnEdit: false,
      protectPublished: true,
      protectRootFiles: true,
      excludedFolders: [],
      excludedTags: [],
      rules: []
    });
    function normalizeFolderPath(input) {
      if (typeof input !== "string") return "";
      return input.trim().replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+|\/+$/g, "");
    }
    function normalizeTag(input) {
      if (typeof input !== "string") return "";
      return input.trim().replace(/^#+/, "").toLowerCase();
    }
    function dedupeStrings(list, normalizeFn) {
      if (!Array.isArray(list)) return [];
      const seen = /* @__PURE__ */ new Set();
      const out = [];
      for (const item of list) {
        const val = normalizeFn(item);
        if (!val || seen.has(val)) continue;
        seen.add(val);
        out.push(val);
      }
      return out;
    }
    function normalizeRule(raw, index = 0) {
      const src = raw && typeof raw === "object" ? raw : {};
      const id = typeof src.id === "string" && src.id.trim() ? src.id.trim() : `rule-${Date.now()}-${index + 1}`;
      const name = typeof src.name === "string" && src.name.trim() ? src.name.trim() : `Rule ${index + 1}`;
      const rawDays = Number(src.inactiveDays);
      const inactiveDays = Number.isFinite(rawDays) && rawDays >= 1 ? Math.floor(rawDays) : 1;
      return {
        id,
        name,
        enabled: src.enabled !== false,
        folder: normalizeFolderPath(src.folder || ""),
        tag: normalizeTag(src.tag || ""),
        inactiveDays,
        destination: typeof src.destination === "string" ? src.destination.trim() : ""
      };
    }
    function normalizePluginData2(raw) {
      const obj = raw && typeof raw === "object" ? raw : {};
      const rawSettings = obj.settings && typeof obj.settings === "object" ? obj.settings : {};
      const rawInterval = Number(rawSettings.sweepIntervalHours);
      const sweepIntervalHours = Number.isFinite(rawInterval) && rawInterval >= 1 ? Math.min(rawInterval, MAX_SWEEP_INTERVAL_HOURS) : rawSettings.sweepIntervalHours !== void 0 ? 1 : DEFAULT_SETTINGS.sweepIntervalHours;
      const archiveRoot = normalizeFolderPath(rawSettings.archiveRoot) || DEFAULT_SETTINGS.archiveRoot;
      const defaultTemplate = typeof rawSettings.defaultTemplate === "string" && rawSettings.defaultTemplate.trim() ? rawSettings.defaultTemplate.trim() : DEFAULT_SETTINGS.defaultTemplate;
      const settings = {
        autoArchive: Boolean(rawSettings.autoArchive ?? DEFAULT_SETTINGS.autoArchive),
        sweepIntervalHours,
        archiveRoot,
        defaultTemplate,
        autoWakeOnEdit: Boolean(rawSettings.autoWakeOnEdit ?? DEFAULT_SETTINGS.autoWakeOnEdit),
        protectPublished: rawSettings.protectPublished !== void 0 ? Boolean(rawSettings.protectPublished) : DEFAULT_SETTINGS.protectPublished,
        protectRootFiles: rawSettings.protectRootFiles !== void 0 ? Boolean(rawSettings.protectRootFiles) : DEFAULT_SETTINGS.protectRootFiles,
        excludedFolders: dedupeStrings(rawSettings.excludedFolders, normalizeFolderPath),
        excludedTags: dedupeStrings(rawSettings.excludedTags, normalizeTag),
        rules: Array.isArray(rawSettings.rules) ? rawSettings.rules.map((r, i) => normalizeRule(r, i)) : []
      };
      const activity = {};
      if (obj.activity && typeof obj.activity === "object") {
        for (const [filePath, entry] of Object.entries(obj.activity)) {
          if (typeof filePath === "string" && filePath && entry && typeof entry === "object" && typeof entry.lastOpened === "number" && Number.isFinite(entry.lastOpened)) {
            activity[filePath] = { lastOpened: entry.lastOpened };
          }
        }
      }
      const history = Array.isArray(obj.history) ? obj.history.filter(
        (item) => item && typeof item === "object" && typeof item.type === "string" && typeof item.at === "number" && Number.isFinite(item.at)
      ).slice(-MAX_HISTORY_ENTRIES) : [];
      return { settings, activity, history };
    }
    module2.exports = {
      DEFAULT_SETTINGS,
      MAX_HISTORY_ENTRIES,
      MAX_SWEEP_INTERVAL_HOURS,
      normalizeFolderPath,
      normalizeTag,
      normalizeRule,
      normalizePluginData: normalizePluginData2
    };
  }
});

// src/features/engine/evaluator.js
var require_evaluator = __commonJS({
  "src/features/engine/evaluator.js"(exports2, module2) {
    "use strict";
    var { normalizeFolderPath, normalizeTag } = require_settings_schema();
    var DAY_MS = 864e5;
    function formatLocalIsoDate(date = /* @__PURE__ */ new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    function isPathInFolder(filePath, folderPath) {
      const normFolder = normalizeFolderPath(folderPath);
      if (!normFolder) return true;
      const normPath = normalizeFolderPath(filePath);
      return normPath === normFolder || normPath.startsWith(`${normFolder}/`);
    }
    function tagMatchesFilter(noteTag, filterTag) {
      const normNote = normalizeTag(noteTag);
      const normFilter = normalizeTag(filterTag);
      if (!normNote || !normFilter) return false;
      return normNote === normFilter || normNote.startsWith(`${normFilter}/`);
    }
    function extractRawFrontmatterTags(frontmatter) {
      if (!frontmatter || typeof frontmatter !== "object") return [];
      const raw = frontmatter.tags ?? frontmatter.tag;
      if (Array.isArray(raw)) {
        return raw.filter((t) => typeof t === "string").map((t) => t.trim().replace(/^#+/, "")).filter(Boolean);
      }
      if (typeof raw === "string") {
        return raw.split(/[,\s]+/).map((t) => t.trim().replace(/^#+/, "")).filter(Boolean);
      }
      return [];
    }
    function extractFrontmatterTags(frontmatter) {
      return extractRawFrontmatterTags(frontmatter).map((t) => t.toLowerCase());
    }
    function getLastUsedMs(fileMtime, activityEntry) {
      const opened = activityEntry && typeof activityEntry.lastOpened === "number" && Number.isFinite(activityEntry.lastOpened) ? activityEntry.lastOpened : 0;
      const mtime = typeof fileMtime === "number" && Number.isFinite(fileMtime) ? fileMtime : 0;
      return Math.max(opened, mtime);
    }
    function getArchivedStatus2({ filePath, frontmatter, archiveRoot }) {
      const normRoot = normalizeFolderPath(archiveRoot || "Archive");
      const inArchiveRoot = normRoot ? isPathInFolder(filePath, normRoot) : false;
      const fm = frontmatter && typeof frontmatter === "object" ? frontmatter : null;
      const hasArchivedFrom = fm !== null && typeof fm.archived_from === "string";
      const fmTags = extractFrontmatterTags(fm);
      const hasArchivedTag = fmTags.includes("archived");
      const isArchived = inArchiveRoot || hasArchivedFrom || hasArchivedTag;
      return {
        isArchived,
        inArchiveRoot,
        archivedFrom: hasArchivedFrom ? normalizeFolderPath(fm.archived_from) : null,
        archivedAt: fm && typeof fm.archived_at === "string" ? fm.archived_at : null
      };
    }
    function getNoteAllTags(note) {
      const combined = [];
      if (Array.isArray(note.allTags)) {
        for (const t of note.allTags) {
          const n = normalizeTag(t);
          if (n) combined.push(n);
        }
      }
      for (const t of extractFrontmatterTags(note.frontmatter)) {
        if (!combined.includes(t)) combined.push(t);
      }
      return combined;
    }
    function parsePerNoteArchiveDirective(frontmatter) {
      if (!frontmatter || typeof frontmatter !== "object") return { type: "none" };
      const val = frontmatter.archive;
      if (val === false) return { type: "never" };
      if (typeof val === "string") {
        const trimmed = val.trim().toLowerCase();
        if (trimmed === "never" || trimmed === "false") return { type: "never" };
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed) && parsed >= 1) {
          return { type: "days", days: Math.floor(parsed) };
        }
      }
      if (typeof val === "number" && Number.isFinite(val) && val >= 1) {
        return { type: "days", days: Math.floor(val) };
      }
      return { type: "none" };
    }
    function findMatchingRule(note, rules) {
      if (!Array.isArray(rules)) return null;
      const noteTags = getNoteAllTags(note);
      for (const rule of rules) {
        if (!rule || rule.enabled === false) continue;
        const ruleFolder = normalizeFolderPath(rule.folder || "");
        if (ruleFolder && !isPathInFolder(note.path, ruleFolder)) continue;
        const ruleTag = normalizeTag(rule.tag || "");
        if (ruleTag && !noteTags.some((t) => tagMatchesFilter(t, ruleTag))) continue;
        return rule;
      }
      return null;
    }
    function findImmunity(note, settings) {
      const fm = note.frontmatter && typeof note.frontmatter === "object" ? note.frontmatter : {};
      const directive = parsePerNoteArchiveDirective(fm);
      if (directive.type === "never") {
        return { immune: true, reason: "Protected by frontmatter (archive: never)" };
      }
      if (settings.protectPublished && fm.publish === true) {
        return { immune: true, reason: "Published note (publish: true)" };
      }
      if (Array.isArray(settings.excludedFolders)) {
        for (const folder of settings.excludedFolders) {
          const norm = normalizeFolderPath(folder);
          if (norm && isPathInFolder(note.path, norm)) {
            return { immune: true, reason: `Excluded folder: ${norm}` };
          }
        }
      }
      const noteTags = getNoteAllTags(note);
      if (Array.isArray(settings.excludedTags)) {
        for (const tag of settings.excludedTags) {
          const norm = normalizeTag(tag);
          if (norm && noteTags.some((t) => tagMatchesFilter(t, norm))) {
            return { immune: true, reason: `Excluded tag: #${norm}` };
          }
        }
      }
      const normFolder = normalizeFolderPath(note.folder || "");
      if (settings.protectRootFiles && !normFolder) {
        return { immune: true, reason: "Vault root file protection is enabled" };
      }
      return { immune: false, reason: null };
    }
    function renderDestinationPath({ template, archiveRoot, folder, filename, date = /* @__PURE__ */ new Date() }) {
      const root = normalizeFolderPath(archiveRoot || "Archive") || "Archive";
      const relFolder = normalizeFolderPath(folder || "");
      const yyyy = String(date.getFullYear());
      const yy = yyyy.slice(-2);
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const tpl = typeof template === "string" && template.trim() ? template.trim() : "{root}/{YYYY}/{folder}";
      const renderedDir = tpl.replace(/\{root\}/g, root).replace(/\{YYYY\}/g, yyyy).replace(/\{YY\}/g, yy).replace(/\{MM\}/g, mm).replace(/\{folder\}/g, relFolder);
      const cleanDir = normalizeFolderPath(renderedDir);
      const cleanFile = String(filename || "").replace(/^\/+/, "");
      return cleanDir ? `${cleanDir}/${cleanFile}` : cleanFile;
    }
    function splitExtension(filePath) {
      const slashIdx = filePath.lastIndexOf("/");
      const dotIdx = filePath.lastIndexOf(".");
      if (dotIdx > slashIdx) {
        return { stem: filePath.slice(0, dotIdx), ext: filePath.slice(dotIdx) };
      }
      return { stem: filePath, ext: "" };
    }
    function resolveCollisionFreePath(targetPath, existsFn, isoDate) {
      if (!existsFn(targetPath)) return targetPath;
      const { stem, ext } = splitExtension(targetPath);
      const firstCandidate = `${stem} (${isoDate})${ext}`;
      if (!existsFn(firstCandidate)) return firstCandidate;
      let counter = 2;
      while (true) {
        const candidate = `${stem} (${isoDate}-${counter})${ext}`;
        if (!existsFn(candidate)) return candidate;
        counter += 1;
      }
    }
    function evaluateNote(note, settings, nowMs) {
      const lastUsedMs = getLastUsedMs(
        note.mtime,
        note.lastOpened !== void 0 ? { lastOpened: note.lastOpened } : void 0
      );
      const inactiveDays = Math.max(0, Math.floor((nowMs - lastUsedMs) / DAY_MS));
      const filename = `${note.basename}.${note.extension || "md"}`;
      const makeIneligible = (reason, rule = null, thresholdDays2 = null) => ({
        eligible: false,
        reason,
        rule,
        inactiveDays,
        thresholdDays: thresholdDays2,
        destinationPath: null
      });
      if (note.isOpenInWorkspace) {
        return makeIneligible("Currently open in workspace");
      }
      const archivedStatus = getArchivedStatus2({
        filePath: note.path,
        frontmatter: note.frontmatter,
        archiveRoot: settings.archiveRoot
      });
      if (archivedStatus.isArchived) {
        return makeIneligible("Already archived");
      }
      const fm = note.frontmatter && typeof note.frontmatter === "object" ? note.frontmatter : {};
      const directive = parsePerNoteArchiveDirective(fm);
      if (directive.type === "never") {
        return makeIneligible("Protected by frontmatter (archive: never)");
      }
      if (settings.protectPublished && fm.publish === true) {
        return makeIneligible("Published note (publish: true)");
      }
      if (directive.type === "days") {
        const matchedRule2 = findMatchingRule(note, settings.rules);
        const thresholdDays2 = directive.days;
        if (nowMs - lastUsedMs < thresholdDays2 * DAY_MS) {
          return makeIneligible("Active within per-note threshold", matchedRule2, thresholdDays2);
        }
        const destinationPath2 = renderDestinationPath({
          template: matchedRule2 && matchedRule2.destination || settings.defaultTemplate,
          archiveRoot: settings.archiveRoot,
          folder: note.folder,
          filename,
          date: new Date(nowMs)
        });
        return {
          eligible: true,
          reason: `Per-note archive: ${thresholdDays2}d`,
          rule: matchedRule2,
          inactiveDays,
          thresholdDays: thresholdDays2,
          destinationPath: destinationPath2
        };
      }
      const immunity = findImmunity(note, settings);
      if (immunity.immune) {
        return makeIneligible(immunity.reason);
      }
      const matchedRule = findMatchingRule(note, settings.rules);
      if (!matchedRule) {
        return makeIneligible("No matching rule");
      }
      const thresholdDays = matchedRule.inactiveDays;
      if (nowMs - lastUsedMs < thresholdDays * DAY_MS) {
        return makeIneligible("Active within rule threshold", matchedRule, thresholdDays);
      }
      const destinationPath = renderDestinationPath({
        template: matchedRule.destination || settings.defaultTemplate,
        archiveRoot: settings.archiveRoot,
        folder: note.folder,
        filename,
        date: new Date(nowMs)
      });
      return {
        eligible: true,
        reason: `Matched rule: ${matchedRule.name}`,
        rule: matchedRule,
        inactiveDays,
        thresholdDays,
        destinationPath
      };
    }
    function resolveWakeDestination({ filePath, filename, frontmatter, archiveRoot, existsFn, isoDate }) {
      const status = getArchivedStatus2({ filePath, frontmatter, archiveRoot });
      if (!status.inArchiveRoot) {
        return { shouldMove: false, targetPath: filePath };
      }
      const targetDir = status.archivedFrom ? normalizeFolderPath(status.archivedFrom) : "";
      const rawTarget = targetDir ? `${targetDir}/${filename}` : filename;
      const targetPath = resolveCollisionFreePath(rawTarget, existsFn, isoDate);
      return { shouldMove: true, targetPath };
    }
    function applyArchiveFrontmatter(fm, { archivedAt, archivedFrom }) {
      fm.archived_at = archivedAt;
      fm.archived_from = normalizeFolderPath(archivedFrom || "");
      const existing = extractRawFrontmatterTags(fm);
      const hasArchived = existing.some((t) => t.toLowerCase() === "archived");
      fm.tags = hasArchived ? existing : [...existing, "archived"];
      if ("tag" in fm) delete fm.tag;
    }
    function clearArchiveFrontmatter(fm) {
      delete fm.archived_at;
      delete fm.archived_from;
      if (fm.tags !== void 0 || fm.tag !== void 0) {
        const remaining = extractRawFrontmatterTags(fm).filter(
          (t) => t.toLowerCase() !== "archived"
        );
        delete fm.tag;
        if (remaining.length > 0) {
          fm.tags = remaining;
        } else {
          delete fm.tags;
        }
      }
    }
    module2.exports = {
      DAY_MS,
      formatLocalIsoDate,
      isPathInFolder,
      tagMatchesFilter,
      extractFrontmatterTags,
      getLastUsedMs,
      getArchivedStatus: getArchivedStatus2,
      findMatchingRule,
      findImmunity,
      evaluateNote,
      renderDestinationPath,
      resolveCollisionFreePath,
      resolveWakeDestination,
      applyArchiveFrontmatter,
      clearArchiveFrontmatter
    };
  }
});

// src/features/activity/index.js
var require_activity = __commonJS({
  "src/features/activity/index.js"(exports2, module2) {
    "use strict";
    var ActivityTracker2 = class {
      constructor(app, plugin, options = {}) {
        this.app = app;
        this.plugin = plugin;
        this.saveDelayMs = typeof options.saveDelayMs === "number" ? options.saveDelayMs : 2e3;
        this.inFlight = /* @__PURE__ */ new Set();
        this.saveTimer = null;
        this.dirty = false;
      }
      load() {
        if (this.app?.workspace?.on) {
          this.plugin.registerEvent(
            this.app.workspace.on("file-open", (file) => {
              if (file && file.path) this.recordOpen(file.path);
            })
          );
        }
        if (this.app?.vault?.on) {
          this.plugin.registerEvent(
            this.app.vault.on("rename", (file, oldPath) => {
              if (file && file.path && oldPath) this.handleRename(oldPath, file.path);
            })
          );
          this.plugin.registerEvent(
            this.app.vault.on("delete", (file) => {
              if (file && file.path) this.handleDelete(file.path);
            })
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
          Promise.resolve(this.plugin.savePluginData()).catch(() => {
          });
        }, this.saveDelayMs);
      }
    };
    module2.exports = { ActivityTracker: ActivityTracker2 };
  }
});

// src/features/archive/index.js
var require_archive = __commonJS({
  "src/features/archive/index.js"(exports2, module2) {
    "use strict";
    var {
      MAX_HISTORY_ENTRIES,
      MAX_SWEEP_INTERVAL_HOURS,
      normalizeFolderPath
    } = require_settings_schema();
    var {
      formatLocalIsoDate,
      getArchivedStatus: getArchivedStatus2,
      findMatchingRule,
      findImmunity,
      evaluateNote,
      renderDestinationPath,
      resolveCollisionFreePath,
      resolveWakeDestination,
      applyArchiveFrontmatter,
      clearArchiveFrontmatter
    } = require_evaluator();
    var STARTUP_SWEEP_DELAY_MS = 15e3;
    var HOUR_MS = 36e5;
    var ArchiveService2 = class {
      constructor(app, plugin, activityTracker, options = {}) {
        this.app = app;
        this.plugin = plugin;
        this.activityTracker = activityTracker;
        this.notify = typeof options.notify === "function" ? options.notify : () => {
        };
        this.autoWakeDebounceMs = typeof options.autoWakeDebounceMs === "number" ? options.autoWakeDebounceMs : 2e3;
        this.startupTimer = null;
        this.intervalTimer = null;
        this.wakeTimers = /* @__PURE__ */ new Map();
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
            })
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
          this.runSweep({ silentWhenEmpty: true }).catch(() => {
          });
        }, STARTUP_SWEEP_DELAY_MS);
        const safeHours = Math.min(
          Math.max(1, sweepIntervalHours || 6),
          MAX_SWEEP_INTERVAL_HOURS
        );
        const intervalMs = safeHours * HOUR_MS;
        this.intervalTimer = setInterval(() => {
          this.runSweep({ silentWhenEmpty: true }).catch(() => {
          });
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
        const status = getArchivedStatus2({
          filePath: scheduledPath,
          frontmatter: cache?.frontmatter,
          archiveRoot: this.plugin.data.settings.archiveRoot
        });
        if (!status.inArchiveRoot) return;
        this.cancelPendingAutoWake(scheduledPath);
        const timer = setTimeout(() => {
          this.wakeTimers.delete(scheduledPath);
          if (this.activityTracker.isInFlight(scheduledPath) || this.activityTracker.isInFlight(file.path)) {
            return;
          }
          const latestCache = this.app.metadataCache.getFileCache(file);
          const latestStatus = getArchivedStatus2({
            filePath: file.path,
            frontmatter: latestCache?.frontmatter,
            archiveRoot: this.plugin.data.settings.archiveRoot
          });
          if (!latestStatus.inArchiveRoot) return;
          this.wakeFile(file).catch(() => {
          });
        }, this.autoWakeDebounceMs);
        this.wakeTimers.set(scheduledPath, timer);
      }
      getOpenFilePaths() {
        const openPaths = /* @__PURE__ */ new Set();
        if (typeof this.app?.workspace?.iterateAllLeaves === "function") {
          this.app.workspace.iterateAllLeaves((leaf) => {
            const file = leaf?.view?.file;
            if (file && file.path) openPaths.add(file.path);
          });
        }
        return openPaths;
      }
      buildNoteDescriptor(file, openPaths = /* @__PURE__ */ new Set()) {
        const cache = this.app.metadataCache.getFileCache(file);
        const frontmatter = cache?.frontmatter || null;
        const inlineTags = Array.isArray(cache?.tags) ? cache.tags.map((t) => typeof t === "string" ? t : t.tag).filter(Boolean) : [];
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
          allTags: inlineTags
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
              destinationPath: evaluation.destinationPath
            });
          }
        }
        candidates.sort((a, b) => b.inactiveDays - a.inactiveDays || a.file.path.localeCompare(b.file.path));
        return candidates;
      }
      checkManualArchive(file, nowMs = Date.now()) {
        const settings = this.plugin.data.settings;
        const descriptor = this.buildNoteDescriptor(file, /* @__PURE__ */ new Set());
        const status = getArchivedStatus2({
          filePath: file.path,
          frontmatter: descriptor.frontmatter,
          archiveRoot: settings.archiveRoot
        });
        const immunity = findImmunity(descriptor, settings);
        const rule = findMatchingRule(descriptor, settings.rules);
        const destinationPath = renderDestinationPath({
          template: rule && rule.destination || settings.defaultTemplate,
          archiveRoot: settings.archiveRoot,
          folder: descriptor.folder,
          filename: file.name || `${file.basename}.${file.extension || "md"}`,
          date: new Date(nowMs)
        });
        return {
          alreadyArchived: status.isArchived,
          immunity,
          destinationPath,
          rule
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
        const currentStatus = getArchivedStatus2({
          filePath: oldPath,
          frontmatter: cache?.frontmatter,
          archiveRoot: settings.archiveRoot
        });
        if (currentStatus.isArchived) {
          throw new Error("Note is already archived");
        }
        const originalFolder = normalizeFolderPath(file.parent?.path || "");
        const filename = file.name || `${file.basename}.${file.extension || "md"}`;
        const rawDest = options.destinationPath || renderDestinationPath({
          template: settings.defaultTemplate,
          archiveRoot: settings.archiveRoot,
          folder: originalFolder,
          filename,
          date
        });
        const destPath = resolveCollisionFreePath(
          rawDest,
          (candidate) => Boolean(this.app.vault.getAbstractFileByPath(candidate)),
          isoDate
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
            ruleId: options.ruleId ?? null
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
          isoDate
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
            to: targetPath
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
          const items = Array.isArray(options.files) ? options.files : this.collectCandidates(nowMs).map((c) => ({
            file: c.file,
            destinationPath: c.destinationPath,
            ruleId: c.rule ? c.rule.id : null
          }));
          const archived = [];
          const failed = [];
          for (const item of items) {
            if (!item?.file?.path || this.activityTracker.isInFlight(item.file.path)) continue;
            const cache = this.app.metadataCache.getFileCache(item.file);
            const status = getArchivedStatus2({
              filePath: item.file.path,
              frontmatter: cache?.frontmatter,
              archiveRoot: settings.archiveRoot
            });
            if (status.isArchived) continue;
            try {
              const res = await this.archiveFile(item.file, {
                destinationPath: item.destinationPath,
                ruleId: item.ruleId ?? null,
                nowMs
              });
              archived.push(res);
            } catch (err) {
              failed.push({ path: item.file?.path || "unknown", error: err });
            }
          }
          if (archived.length > 0 || !options.silentWhenEmpty && failed.length === 0) {
            const label = archived.length === 0 ? "Standard Archive: No notes eligible for archiving." : archived.length === 1 ? "Standard Archive: Archived 1 inactive note." : `Standard Archive: Archived ${archived.length} inactive notes.`;
            this.notify(failed.length > 0 ? `${label} (${failed.length} failed)` : label);
          } else if (failed.length > 0) {
            this.notify(`Standard Archive: Failed to archive ${failed.length} note(s).`);
          }
          return { archived, failed };
        } finally {
          this.isSweeping = false;
        }
      }
    };
    module2.exports = { ArchiveService: ArchiveService2 };
  }
});

// src/features/ui/banner.js
var require_banner = __commonJS({
  "src/features/ui/banner.js"(exports2, module2) {
    "use strict";
    var { MarkdownView, Notice: Notice2 } = require("obsidian");
    var { getArchivedStatus: getArchivedStatus2 } = require_evaluator();
    var BANNER_CLASS = "stnd-archive-banner";
    var ArchivedBannerManager2 = class {
      constructor(app, plugin, archiveService) {
        this.app = app;
        this.plugin = plugin;
        this.archiveService = archiveService;
      }
      load() {
        this.plugin.registerEvent(
          this.app.workspace.on("file-open", () => this.refreshAll())
        );
        this.plugin.registerEvent(
          this.app.workspace.on("layout-change", () => this.refreshAll())
        );
        this.plugin.registerEvent(
          this.app.metadataCache.on("changed", (file) => {
            this.refreshForFile(file);
          })
        );
        this.plugin.registerEvent(
          this.app.vault.on("rename", (file) => {
            this.refreshForFile(file);
          })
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
        const status = getArchivedStatus2({
          filePath: file.path,
          frontmatter: cache?.frontmatter,
          archiveRoot: this.plugin.data.settings.archiveRoot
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
          textEl.setText(`${datePart} \xB7 from ${origin}`);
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
            new Notice2(
              res.moved ? `Standard Archive: Restored to ${res.to}` : "Standard Archive: Cleared archived status."
            );
            this.refreshAll();
          } catch (err) {
            btn.disabled = false;
            new Notice2(`Standard Archive: Could not wake note (${err?.message || err}).`);
          }
        });
      }
    };
    module2.exports = { ArchivedBannerManager: ArchivedBannerManager2 };
  }
});

// src/features/ui/modals.js
var require_modals = __commonJS({
  "src/features/ui/modals.js"(exports2, module2) {
    "use strict";
    var { Modal, Notice: Notice2 } = require("obsidian");
    var PreviewSweepModal2 = class extends Modal {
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
            text: "No notes are currently eligible for archiving."
          });
          const footer2 = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
          const closeBtn = footer2.createEl("button", { text: "Close" });
          closeBtn.addEventListener("click", () => this.close());
          return;
        }
        const selectedCount = this.items.filter((i) => i.selected).length;
        contentEl.createEl("p", {
          cls: "stnd-archive-preview-summary",
          text: `${this.items.length} eligible note(s). Review below before moving anything.`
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
            text: `${ruleLabel} \xB7 ${item.inactiveDays}d inactive (threshold ${item.thresholdDays}d)`
          });
          meta.createDiv({
            cls: "stnd-archive-preview-path",
            text: `${item.file.path} \u2192 ${item.destinationPath}`
          });
          const protectBtn = row.createEl("button", { text: "Protect" });
          protectBtn.setAttr("aria-label", "Set archive: never on this note");
          protectBtn.addEventListener("click", async () => {
            protectBtn.disabled = true;
            try {
              await this.archiveService.protectFile(item.file);
              this.items = this.items.filter((x) => x !== item);
              new Notice2(`Standard Archive: Protected "${item.file.basename}" (archive: never).`);
              this.render();
            } catch (err) {
              protectBtn.disabled = false;
              new Notice2(`Standard Archive: Could not protect note (${err?.message || err}).`);
            }
          });
        }
        const footer = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
        const cancelBtn = footer.createEl("button", { text: "Cancel" });
        cancelBtn.addEventListener("click", () => this.close());
        this.confirmBtn = footer.createEl("button", {
          cls: "mod-cta",
          text: `Archive selected (${selectedCount})`
        });
        this.confirmBtn.disabled = selectedCount === 0;
        this.confirmBtn.addEventListener("click", async () => {
          const chosen = this.items.filter((i) => i.selected);
          if (chosen.length === 0) return;
          this.confirmBtn.disabled = true;
          this.confirmBtn.setText("Archiving\u2026");
          await this.archiveService.runSweep({
            files: chosen.map((c) => ({
              file: c.file,
              destinationPath: c.destinationPath,
              ruleId: c.rule ? c.rule.id : null
            }))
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
    };
    var ConfirmProtectedArchiveModal2 = class extends Modal {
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
          text: `"${this.file.basename}" is protected from archiving: ${this.reason}.`
        });
        contentEl.createEl("p", {
          cls: "stnd-archive-preview-path",
          text: `Destination: ${this.destinationPath}`
        });
        const footer = contentEl.createDiv({ cls: "stnd-archive-modal-footer" });
        const cancelBtn = footer.createEl("button", { text: "Cancel" });
        cancelBtn.addEventListener("click", () => this.close());
        const confirmBtn = footer.createEl("button", {
          cls: "mod-warning",
          text: "Archive anyway"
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
    };
    module2.exports = {
      PreviewSweepModal: PreviewSweepModal2,
      ConfirmProtectedArchiveModal: ConfirmProtectedArchiveModal2
    };
  }
});

// src/features/settings/index.js
var require_settings = __commonJS({
  "src/features/settings/index.js"(exports2, module2) {
    "use strict";
    var { PluginSettingTab, Setting } = require("obsidian");
    var {
      MAX_SWEEP_INTERVAL_HOURS,
      normalizeFolderPath,
      normalizeRule,
      normalizeTag
    } = require_settings_schema();
    var { PreviewSweepModal: PreviewSweepModal2 } = require_modals();
    function parseLines(text, normalizeFn) {
      const seen = /* @__PURE__ */ new Set();
      const out = [];
      for (const line of String(text || "").split(/\r?\n/)) {
        const val = normalizeFn(line);
        if (!val || seen.has(val)) continue;
        seen.add(val);
        out.push(val);
      }
      return out;
    }
    var StandardArchiveSettingTab2 = class extends PluginSettingTab {
      constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
        this.saveTimer = null;
        this.dirty = false;
      }
      scheduleSave() {
        this.dirty = true;
        if (this.saveTimer) clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => {
          this.saveTimer = null;
          if (!this.dirty) return;
          this.dirty = false;
          this.plugin.savePluginData().catch(() => {
          });
        }, 300);
      }
      hide() {
        if (this.saveTimer) {
          clearTimeout(this.saveTimer);
          this.saveTimer = null;
        }
        if (this.dirty) {
          this.dirty = false;
          this.plugin.savePluginData().catch(() => {
          });
        }
      }
      display() {
        const { containerEl } = this;
        containerEl.empty();
        const settings = this.plugin.data.settings;
        new Setting(containerEl).setName("General").setHeading();
        new Setting(containerEl).setName("Enable automatic archiving").setDesc("Off by default. Run Preview archive sweep first to verify your rules before enabling.").addToggle(
          (toggle) => toggle.setValue(settings.autoArchive).onChange(async (value) => {
            settings.autoArchive = value;
            await this.plugin.savePluginData();
            this.plugin.archiveService.rescheduleAutoSweep();
          })
        );
        new Setting(containerEl).setName("Sweep interval (hours)").setDesc("How often automatic sweeps run while Obsidian is open.").addText(
          (text) => text.setPlaceholder("6").setValue(String(settings.sweepIntervalHours)).onChange(async (value) => {
            const parsed = Number(value);
            if (!Number.isFinite(parsed) || parsed < 1) return;
            settings.sweepIntervalHours = Math.min(parsed, MAX_SWEEP_INTERVAL_HOURS);
            await this.plugin.savePluginData();
            this.plugin.archiveService.rescheduleAutoSweep();
          })
        );
        new Setting(containerEl).setName("Archive root folder").setDesc("Base folder for archived notes. Always excluded from re-archiving.").addText(
          (text) => text.setPlaceholder("Archive").setValue(settings.archiveRoot).onChange(async (value) => {
            settings.archiveRoot = normalizeFolderPath(value) || "Archive";
            await this.plugin.savePluginData();
            this.plugin.bannerManager.refreshAll();
          })
        );
        new Setting(containerEl).setName("Default destination template").setDesc("Placeholders: {root}, {YYYY}, {YY}, {MM}, {folder}.").addText(
          (text) => text.setPlaceholder("{root}/{YYYY}/{folder}").setValue(settings.defaultTemplate).onChange(async (value) => {
            settings.defaultTemplate = value.trim() || "{root}/{YYYY}/{folder}";
            await this.plugin.savePluginData();
          })
        );
        new Setting(containerEl).setName("Auto-wake on edit").setDesc("Off by default. When enabled, editing a note inside Archive restores it automatically after a short pause.").addToggle(
          (toggle) => toggle.setValue(settings.autoWakeOnEdit).onChange(async (value) => {
            settings.autoWakeOnEdit = value;
            await this.plugin.savePluginData();
          })
        );
        new Setting(containerEl).setName("Dry-run preview").setDesc("Inspect all notes currently eligible for archiving without moving anything.").addButton(
          (btn) => btn.setButtonText("Preview archive sweep").onClick(() => {
            const candidates = this.plugin.archiveService.collectCandidates();
            new PreviewSweepModal2(this.app, this.plugin.archiveService, candidates).open();
          })
        );
        new Setting(containerEl).setName("Rules (first match wins)").setHeading();
        if (settings.rules.length === 0) {
          containerEl.createEl("p", {
            cls: "stnd-archive-preview-summary",
            text: "No rules configured yet. Rules are opt-in: notes are untouched until matched by an enabled rule (or per-note archive: <days>)."
          });
        }
        settings.rules.forEach((rule, index) => {
          const card = containerEl.createDiv({ cls: "stnd-archive-rule-card" });
          const header = card.createDiv({ cls: "stnd-archive-rule-header" });
          const nameInput = header.createEl("input", { type: "text", value: rule.name });
          nameInput.placeholder = `Rule ${index + 1}`;
          nameInput.addEventListener("input", () => {
            rule.name = nameInput.value.trim() || `Rule ${index + 1}`;
            this.scheduleSave();
          });
          const actions = header.createDiv({ cls: "stnd-archive-rule-actions" });
          const enabledCheckbox = actions.createEl("input", { type: "checkbox" });
          enabledCheckbox.checked = rule.enabled;
          enabledCheckbox.setAttr("aria-label", "Enable rule");
          enabledCheckbox.addEventListener("change", async () => {
            rule.enabled = enabledCheckbox.checked;
            await this.plugin.savePluginData();
          });
          const upBtn = actions.createEl("button", { text: "\u2191" });
          upBtn.disabled = index === 0;
          upBtn.setAttr("aria-label", "Move rule up");
          upBtn.addEventListener("click", async () => {
            if (index === 0) return;
            const tmp = settings.rules[index - 1];
            settings.rules[index - 1] = settings.rules[index];
            settings.rules[index] = tmp;
            await this.plugin.savePluginData();
            this.display();
          });
          const downBtn = actions.createEl("button", { text: "\u2193" });
          downBtn.disabled = index === settings.rules.length - 1;
          downBtn.setAttr("aria-label", "Move rule down");
          downBtn.addEventListener("click", async () => {
            if (index >= settings.rules.length - 1) return;
            const tmp = settings.rules[index + 1];
            settings.rules[index + 1] = settings.rules[index];
            settings.rules[index] = tmp;
            await this.plugin.savePluginData();
            this.display();
          });
          const delBtn = actions.createEl("button", { text: "Delete" });
          delBtn.addEventListener("click", async () => {
            settings.rules.splice(index, 1);
            await this.plugin.savePluginData();
            this.display();
          });
          const grid = card.createDiv({ cls: "stnd-archive-rule-grid" });
          const addField = (labelText, value, placeholder, onInput, wide = false, type = "text") => {
            const field = grid.createDiv({
              cls: wide ? "stnd-archive-rule-field stnd-archive-rule-field-wide" : "stnd-archive-rule-field"
            });
            field.createEl("label", { text: labelText });
            const input = field.createEl("input", { type, value: String(value ?? "") });
            input.placeholder = placeholder;
            input.addEventListener("input", () => onInput(input.value));
          };
          addField("Folder prefix (optional)", rule.folder, "e.g. Logs or Projets", (val) => {
            rule.folder = normalizeFolderPath(val);
            this.scheduleSave();
          });
          addField("Tag filter (optional)", rule.tag, "e.g. projet", (val) => {
            rule.tag = normalizeTag(val);
            this.scheduleSave();
          });
          addField(
            "Inactive days",
            rule.inactiveDays,
            "30",
            (val) => {
              const days = Number(val);
              if (!Number.isFinite(days) || days < 1) return;
              rule.inactiveDays = Math.floor(days);
              this.scheduleSave();
            },
            false,
            "number"
          );
          addField(
            "Destination override (optional)",
            rule.destination,
            settings.defaultTemplate,
            (val) => {
              rule.destination = val.trim();
              this.scheduleSave();
            }
          );
        });
        new Setting(containerEl).addButton(
          (btn) => btn.setButtonText("Add rule").setCta().onClick(async () => {
            settings.rules.push(
              normalizeRule(
                { name: `Rule ${settings.rules.length + 1}`, inactiveDays: 30 },
                settings.rules.length
              )
            );
            await this.plugin.savePluginData();
            this.display();
          })
        );
        new Setting(containerEl).setName("Immunities").setHeading();
        new Setting(containerEl).setName("Protect published notes (publish: true)").setDesc("Never automatically archive notes marked with publish: true in frontmatter.").addToggle(
          (toggle) => toggle.setValue(settings.protectPublished).onChange(async (value) => {
            settings.protectPublished = value;
            await this.plugin.savePluginData();
          })
        );
        new Setting(containerEl).setName("Protect vault-root files").setDesc("Skip Markdown files directly in the vault root unless explicitly targeted by per-note archive: <days>.").addToggle(
          (toggle) => toggle.setValue(settings.protectRootFiles).onChange(async (value) => {
            settings.protectRootFiles = value;
            await this.plugin.savePluginData();
          })
        );
        const foldersSetting = new Setting(containerEl).setName("Excluded folders").setDesc("One folder path per line. Notes inside these folders are never archived automatically.");
        const foldersArea = foldersSetting.controlEl.createEl("textarea", {
          cls: "stnd-archive-textarea"
        });
        foldersArea.placeholder = "Journal\nKernel";
        foldersArea.value = settings.excludedFolders.join("\n");
        foldersArea.addEventListener("input", () => {
          settings.excludedFolders = parseLines(foldersArea.value, normalizeFolderPath);
          this.scheduleSave();
        });
        const tagsSetting = new Setting(containerEl).setName("Excluded tags").setDesc("One tag per line (without #). Matches nested subtags too.");
        const tagsArea = tagsSetting.controlEl.createEl("textarea", {
          cls: "stnd-archive-textarea"
        });
        tagsArea.placeholder = "sos\nevergreen";
        tagsArea.value = settings.excludedTags.join("\n");
        tagsArea.addEventListener("input", () => {
          settings.excludedTags = parseLines(tagsArea.value, normalizeTag);
          this.scheduleSave();
        });
      }
    };
    module2.exports = { StandardArchiveSettingTab: StandardArchiveSettingTab2 };
  }
});

// src/main.js
var { Notice, Plugin } = require("obsidian");
var { normalizePluginData } = require_settings_schema();
var { getArchivedStatus } = require_evaluator();
var { ActivityTracker } = require_activity();
var { ArchiveService } = require_archive();
var { ArchivedBannerManager } = require_banner();
var { PreviewSweepModal, ConfirmProtectedArchiveModal } = require_modals();
var { StandardArchiveSettingTab } = require_settings();
var StandardArchivePlugin = class extends Plugin {
  async onload() {
    this.data = normalizePluginData(await this.loadData());
    this.activityTracker = new ActivityTracker(this.app, this);
    this.archiveService = new ArchiveService(this.app, this, this.activityTracker, {
      notify: (msg) => new Notice(msg)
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
      }
    });
    this.addCommand({
      id: "run-archive-sweep-now",
      name: "Run archive sweep now",
      callback: async () => {
        await this.archiveService.runSweep({ silentWhenEmpty: false });
        this.bannerManager.refreshAll();
      }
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
            ruleId: check.rule ? check.rule.id : null
          });
          new Notice(`Standard Archive: Moved to ${res.to}`);
          this.bannerManager.refreshAll();
        };
        if (check.immunity.immune) {
          new ConfirmProtectedArchiveModal(this.app, {
            file,
            reason: check.immunity.reason,
            destinationPath: check.destinationPath,
            onConfirm: executeArchive
          }).open();
          return;
        }
        await executeArchive();
      }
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
          archiveRoot: this.data.settings.archiveRoot
        });
        if (!status.isArchived) {
          new Notice("Standard Archive: This note is not archived.");
          return;
        }
        const res = await this.archiveService.wakeFile(file);
        new Notice(
          res.moved ? `Standard Archive: Restored to ${res.to}` : "Standard Archive: Cleared archived status."
        );
        this.bannerManager.refreshAll();
      }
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
      }
    });
  }
};
module.exports = StandardArchivePlugin;
