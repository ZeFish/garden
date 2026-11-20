"use strict";

const { normalizeFolderPath, normalizeTag } = require("../../settings-schema.js");

const DAY_MS = 86_400_000;

function formatLocalIsoDate(date = new Date()) {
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
    return raw
      .filter((t) => typeof t === "string")
      .map((t) => t.trim().replace(/^#+/, ""))
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,\s]+/)
      .map((t) => t.trim().replace(/^#+/, ""))
      .filter(Boolean);
  }
  return [];
}

function extractFrontmatterTags(frontmatter) {
  return extractRawFrontmatterTags(frontmatter).map((t) => t.toLowerCase());
}

function getLastUsedMs(fileMtime, activityEntry) {
  const opened =
    activityEntry && typeof activityEntry.lastOpened === "number" && Number.isFinite(activityEntry.lastOpened)
      ? activityEntry.lastOpened
      : 0;
  const mtime = typeof fileMtime === "number" && Number.isFinite(fileMtime) ? fileMtime : 0;
  return Math.max(opened, mtime);
}

function getArchivedStatus({ filePath, frontmatter, archiveRoot }) {
  const normRoot = normalizeFolderPath(archiveRoot || "Archive");
  const inArchiveRoot = normRoot ? isPathInFolder(filePath, normRoot) : false;
  const fm = frontmatter && typeof frontmatter === "object" ? frontmatter : null;
  const hasArchivedFrom =
    fm !== null && typeof fm.archived_from === "string";
  const fmTags = extractFrontmatterTags(fm);
  const hasArchivedTag = fmTags.includes("archived");
  const isArchived = inArchiveRoot || hasArchivedFrom || hasArchivedTag;

  return {
    isArchived,
    inArchiveRoot,
    archivedFrom: hasArchivedFrom ? normalizeFolderPath(fm.archived_from) : null,
    archivedAt: fm && typeof fm.archived_at === "string" ? fm.archived_at : null,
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

function renderDestinationPath({ template, archiveRoot, folder, filename, date = new Date() }) {
  const root = normalizeFolderPath(archiveRoot || "Archive") || "Archive";
  const relFolder = normalizeFolderPath(folder || "");
  const yyyy = String(date.getFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");

  const tpl =
    typeof template === "string" && template.trim()
      ? template.trim()
      : "{root}/{YYYY}/{folder}";

  const renderedDir = tpl
    .replace(/\{root\}/g, root)
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{YY\}/g, yy)
    .replace(/\{MM\}/g, mm)
    .replace(/\{folder\}/g, relFolder);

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
    note.lastOpened !== undefined ? { lastOpened: note.lastOpened } : undefined,
  );
  const inactiveDays = Math.max(0, Math.floor((nowMs - lastUsedMs) / DAY_MS));
  const filename = `${note.basename}.${note.extension || "md"}`;

  const makeIneligible = (reason, rule = null, thresholdDays = null) => ({
    eligible: false,
    reason,
    rule,
    inactiveDays,
    thresholdDays,
    destinationPath: null,
  });

  if (note.isOpenInWorkspace) {
    return makeIneligible("Currently open in workspace");
  }

  const archivedStatus = getArchivedStatus({
    filePath: note.path,
    frontmatter: note.frontmatter,
    archiveRoot: settings.archiveRoot,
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
    const matchedRule = findMatchingRule(note, settings.rules);
    const thresholdDays = directive.days;
    if (nowMs - lastUsedMs < thresholdDays * DAY_MS) {
      return makeIneligible("Active within per-note threshold", matchedRule, thresholdDays);
    }
    const destinationPath = renderDestinationPath({
      template: (matchedRule && matchedRule.destination) || settings.defaultTemplate,
      archiveRoot: settings.archiveRoot,
      folder: note.folder,
      filename,
      date: new Date(nowMs),
    });
    return {
      eligible: true,
      reason: `Per-note archive: ${thresholdDays}d`,
      rule: matchedRule,
      inactiveDays,
      thresholdDays,
      destinationPath,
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
    date: new Date(nowMs),
  });

  return {
    eligible: true,
    reason: `Matched rule: ${matchedRule.name}`,
    rule: matchedRule,
    inactiveDays,
    thresholdDays,
    destinationPath,
  };
}

function resolveWakeDestination({ filePath, filename, frontmatter, archiveRoot, existsFn, isoDate }) {
  const status = getArchivedStatus({ filePath, frontmatter, archiveRoot });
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

  if (fm.tags !== undefined || fm.tag !== undefined) {
    const remaining = extractRawFrontmatterTags(fm).filter(
      (t) => t.toLowerCase() !== "archived",
    );
    delete fm.tag;
    if (remaining.length > 0) {
      fm.tags = remaining;
    } else {
      delete fm.tags;
    }
  }
}

module.exports = {
  DAY_MS,
  formatLocalIsoDate,
  isPathInFolder,
  tagMatchesFilter,
  extractFrontmatterTags,
  getLastUsedMs,
  getArchivedStatus,
  findMatchingRule,
  findImmunity,
  evaluateNote,
  renderDestinationPath,
  resolveCollisionFreePath,
  resolveWakeDestination,
  applyArchiveFrontmatter,
  clearArchiveFrontmatter,
};
