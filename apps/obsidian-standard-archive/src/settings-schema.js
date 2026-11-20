"use strict";

const MAX_HISTORY_ENTRIES = 500;
const MAX_SWEEP_INTERVAL_HOURS = 596;

const DEFAULT_SETTINGS = Object.freeze({
  autoArchive: false,
  sweepIntervalHours: 6,
  archiveRoot: "Archive",
  defaultTemplate: "{root}/{YYYY}/{folder}",
  autoWakeOnEdit: false,
  protectPublished: true,
  protectRootFiles: true,
  excludedFolders: [],
  excludedTags: [],
  rules: [],
});

function normalizeFolderPath(input) {
  if (typeof input !== "string") return "";
  return input
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
}

function normalizeTag(input) {
  if (typeof input !== "string") return "";
  return input.trim().replace(/^#+/, "").toLowerCase();
}

function dedupeStrings(list, normalizeFn) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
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
  const id =
    typeof src.id === "string" && src.id.trim()
      ? src.id.trim()
      : `rule-${Date.now()}-${index + 1}`;
  const name =
    typeof src.name === "string" && src.name.trim()
      ? src.name.trim()
      : `Rule ${index + 1}`;
  const rawDays = Number(src.inactiveDays);
  const inactiveDays =
    Number.isFinite(rawDays) && rawDays >= 1 ? Math.floor(rawDays) : 1;

  return {
    id,
    name,
    enabled: src.enabled !== false,
    folder: normalizeFolderPath(src.folder || ""),
    tag: normalizeTag(src.tag || ""),
    inactiveDays,
    destination: typeof src.destination === "string" ? src.destination.trim() : "",
  };
}

function normalizePluginData(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const rawSettings =
    obj.settings && typeof obj.settings === "object" ? obj.settings : {};

  const rawInterval = Number(rawSettings.sweepIntervalHours);
  const sweepIntervalHours =
    Number.isFinite(rawInterval) && rawInterval >= 1
      ? Math.min(rawInterval, MAX_SWEEP_INTERVAL_HOURS)
      : rawSettings.sweepIntervalHours !== undefined
        ? 1
        : DEFAULT_SETTINGS.sweepIntervalHours;

  const archiveRoot =
    normalizeFolderPath(rawSettings.archiveRoot) || DEFAULT_SETTINGS.archiveRoot;
  const defaultTemplate =
    typeof rawSettings.defaultTemplate === "string" && rawSettings.defaultTemplate.trim()
      ? rawSettings.defaultTemplate.trim()
      : DEFAULT_SETTINGS.defaultTemplate;

  const settings = {
    autoArchive: Boolean(rawSettings.autoArchive ?? DEFAULT_SETTINGS.autoArchive),
    sweepIntervalHours,
    archiveRoot,
    defaultTemplate,
    autoWakeOnEdit: Boolean(rawSettings.autoWakeOnEdit ?? DEFAULT_SETTINGS.autoWakeOnEdit),
    protectPublished:
      rawSettings.protectPublished !== undefined
        ? Boolean(rawSettings.protectPublished)
        : DEFAULT_SETTINGS.protectPublished,
    protectRootFiles:
      rawSettings.protectRootFiles !== undefined
        ? Boolean(rawSettings.protectRootFiles)
        : DEFAULT_SETTINGS.protectRootFiles,
    excludedFolders: dedupeStrings(rawSettings.excludedFolders, normalizeFolderPath),
    excludedTags: dedupeStrings(rawSettings.excludedTags, normalizeTag),
    rules: Array.isArray(rawSettings.rules)
      ? rawSettings.rules.map((r, i) => normalizeRule(r, i))
      : [],
  };

  const activity = {};
  if (obj.activity && typeof obj.activity === "object") {
    for (const [filePath, entry] of Object.entries(obj.activity)) {
      if (
        typeof filePath === "string" &&
        filePath &&
        entry &&
        typeof entry === "object" &&
        typeof entry.lastOpened === "number" &&
        Number.isFinite(entry.lastOpened)
      ) {
        activity[filePath] = { lastOpened: entry.lastOpened };
      }
    }
  }

  const history = Array.isArray(obj.history)
    ? obj.history
        .filter(
          (item) =>
            item &&
            typeof item === "object" &&
            typeof item.type === "string" &&
            typeof item.at === "number" &&
            Number.isFinite(item.at),
        )
        .slice(-MAX_HISTORY_ENTRIES)
    : [];

  return { settings, activity, history };
}

module.exports = {
  DEFAULT_SETTINGS,
  MAX_HISTORY_ENTRIES,
  MAX_SWEEP_INTERVAL_HOURS,
  normalizeFolderPath,
  normalizeTag,
  normalizeRule,
  normalizePluginData,
};
