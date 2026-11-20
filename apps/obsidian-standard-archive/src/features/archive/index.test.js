"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_SETTINGS, MAX_HISTORY_ENTRIES } = require("../../settings-schema.js");
const { DAY_MS } = require("../engine/evaluator.js");
const { ActivityTracker } = require("../activity/index.js");
const { ArchiveService } = require("./index.js");

const NOW = new Date(2026, 10, 20, 12, 0, 0).getTime();

function createMockEnv(initialFiles = [], settingsOverrides = {}) {
  const files = new Map();
  const folders = new Set();
  const frontmatters = new Map();
  const inlineTags = new Map();
  const listeners = { modify: [], rename: [], delete: [], "file-open": [] };
  const renameErrors = new Map();
  let renameCalls = 0;

  function addFile(path, { mtime = NOW - 90 * DAY_MS, frontmatter = {}, tags = [] } = {}) {
    const slash = path.lastIndexOf("/");
    const folderPath = slash === -1 ? "" : path.slice(0, slash);
    const filename = slash === -1 ? path : path.slice(slash + 1);
    const dot = filename.lastIndexOf(".");
    const basename = dot === -1 ? filename : filename.slice(0, dot);
    const extension = dot === -1 ? "" : filename.slice(dot + 1);
    const file = {
      path,
      name: filename,
      basename,
      extension,
      parent: { path: folderPath },
      stat: { mtime },
    };
    files.set(path, file);
    frontmatters.set(path, { ...frontmatter });
    inlineTags.set(path, [...tags]);
    if (folderPath) {
      const parts = folderPath.split("/");
      let acc = "";
      for (const p of parts) {
        acc = acc ? `${acc}/${p}` : p;
        folders.add(acc);
      }
    }
    return file;
  }

  for (const spec of initialFiles) {
    addFile(spec.path, spec);
  }

  const app = {
    vault: {
      on(event, cb) {
        listeners[event]?.push(cb);
        return { event, cb };
      },
      getMarkdownFiles() {
        return Array.from(files.values()).filter((f) => f.extension === "md");
      },
      getAbstractFileByPath(p) {
        if (files.has(p)) return files.get(p);
        if (folders.has(p)) return { path: p, isFolder: true };
        return null;
      },
      async createFolder(p) {
        folders.add(p);
      },
    },
    fileManager: {
      async processFrontMatter(file, fn) {
        const fm = frontmatters.get(file.path) || {};
        fn(fm);
        frontmatters.set(file.path, fm);
        for (const cb of listeners.modify) cb(file);
      },
      async renameFile(file, newPath) {
        renameCalls += 1;
        if (renameErrors.has(file.path)) {
          throw new Error(renameErrors.get(file.path));
        }
        const oldPath = file.path;
        const fm = frontmatters.get(oldPath);
        const itags = inlineTags.get(oldPath);
        files.delete(oldPath);
        frontmatters.delete(oldPath);
        inlineTags.delete(oldPath);

        const slash = newPath.lastIndexOf("/");
        const folderPath = slash === -1 ? "" : newPath.slice(0, slash);
        const filename = slash === -1 ? newPath : newPath.slice(slash + 1);
        const dot = filename.lastIndexOf(".");
        file.path = newPath;
        file.name = filename;
        file.basename = dot === -1 ? filename : filename.slice(0, dot);
        file.parent = { path: folderPath };

        files.set(newPath, file);
        frontmatters.set(newPath, fm);
        inlineTags.set(newPath, itags);
        for (const cb of listeners.rename) cb(file, oldPath);
      },
    },
    metadataCache: {
      getFileCache(file) {
        return {
          frontmatter: frontmatters.get(file.path) || {},
          tags: (inlineTags.get(file.path) || []).map((t) => ({ tag: t })),
        };
      },
    },
    workspace: {
      on(event, cb) {
        listeners[event]?.push(cb);
        return { event, cb };
      },
      onLayoutReady(cb) {
        cb();
      },
      iterateAllLeaves() {},
    },
  };

  const plugin = {
    data: {
      settings: {
        ...DEFAULT_SETTINGS,
        rules: [
          { id: "logs", name: "Logs", enabled: true, folder: "Logs", tag: "", inactiveDays: 14, destination: "" },
        ],
        ...settingsOverrides,
      },
      activity: {},
      history: [],
    },
    registerEvent() {},
    async savePluginData() {},
  };

  const tracker = new ActivityTracker(app, plugin, { saveDelayMs: 10 });
  tracker.load();
  const service = new ArchiveService(app, plugin, tracker, {
    notify() {},
    autoWakeDebounceMs: 10,
  });

  return {
    app,
    plugin,
    tracker,
    service,
    files,
    folders,
    frontmatters,
    renameErrors,
    get renameCalls() {
      return renameCalls;
    },
  };
}

describe("ArchiveService", () => {
  it("archives a file cleanly, suppresses self-induced events, releases inFlight, and records history (Review Focus #4)", async () => {
    const env = createMockEnv([{ path: "Logs/2026-08-01.md" }]);
    const file = env.files.get("Logs/2026-08-01.md");

    const res = await env.service.archiveFile(file, { nowMs: NOW });
    assert.deepEqual(res, { from: "Logs/2026-08-01.md", to: "Archive/2026/Logs/2026-08-01.md" });
    assert.ok(env.folders.has("Archive/2026/Logs"));
    assert.equal(env.files.has("Logs/2026-08-01.md"), false);
    assert.equal(env.files.has("Archive/2026/Logs/2026-08-01.md"), true);

    const fm = env.frontmatters.get("Archive/2026/Logs/2026-08-01.md");
    assert.equal(fm.archived_at, "2026-11-20");
    assert.equal(fm.archived_from, "Logs");
    assert.ok(fm.tags.includes("archived"));

    assert.equal(env.tracker.isInFlight("Logs/2026-08-01.md"), false);
    assert.equal(env.tracker.isInFlight("Archive/2026/Logs/2026-08-01.md"), false);
    assert.equal(env.plugin.data.history.length, 1);
    assert.equal(env.plugin.data.history[0].type, "archive");
  });

  it("wakes inside-archive notes back to archived_from and clears outside-archive notes in place", async () => {
    const env = createMockEnv([
      {
        path: "Archive/2026/Projets/Idea.md",
        frontmatter: { archived_at: "2026-10-01", archived_from: "Projets", tags: ["projet", "archived"] },
      },
      {
        path: "Projets/Manual.md",
        frontmatter: { archived_at: "2026-10-01", archived_from: "Old", tags: ["archived"] },
      },
    ]);

    const resIn = await env.service.wakeFile(env.files.get("Archive/2026/Projets/Idea.md"), { nowMs: NOW });
    assert.deepEqual(resIn, { moved: true, from: "Archive/2026/Projets/Idea.md", to: "Projets/Idea.md" });
    assert.equal(env.frontmatters.get("Projets/Idea.md").archived_from, undefined);
    assert.deepEqual(env.frontmatters.get("Projets/Idea.md").tags, ["projet"]);
    assert.equal(env.tracker.getEntry("Projets/Idea.md").lastOpened, NOW);

    const callsBefore = env.renameCalls;
    const resOut = await env.service.wakeFile(env.files.get("Projets/Manual.md"), { nowMs: NOW });
    assert.deepEqual(resOut, { moved: false, from: "Projets/Manual.md", to: "Projets/Manual.md" });
    assert.equal(env.renameCalls, callsBefore);
    assert.equal(env.frontmatters.get("Projets/Manual.md").archived_from, undefined);
    assert.equal(env.frontmatters.get("Projets/Manual.md").tags, undefined);
  });

  it("isolates partial failures mid-sweep, releases inFlight, and caps history (Review Focus #5)", async () => {
    const env = createMockEnv([
      { path: "Logs/bad.md" },
      { path: "Logs/good.md" },
    ]);
    env.renameErrors.set("Logs/bad.md", "disk busy");

    for (let i = 0; i < MAX_HISTORY_ENTRIES; i += 1) {
      env.plugin.data.history.push({ type: "archive", at: i, from: `x${i}.md`, to: `Archive/x${i}.md` });
    }

    const result = await env.service.runSweep({ nowMs: NOW });
    assert.equal(result.archived.length, 1);
    assert.equal(result.archived[0].from, "Logs/good.md");
    assert.equal(result.failed.length, 1);
    assert.equal(result.failed[0].path, "Logs/bad.md");
    assert.equal(env.tracker.isInFlight("Logs/bad.md"), false);
    assert.equal(env.plugin.data.history.length, MAX_HISTORY_ENTRIES);
  });

  it("protects a file by setting archive: never in frontmatter", async () => {
    const env = createMockEnv([{ path: "Logs/keep.md" }]);
    await env.service.protectFile(env.files.get("Logs/keep.md"));
    assert.equal(env.frontmatters.get("Logs/keep.md").archive, "never");
  });

  it("prevents stale preview sweeps and overlapping runs from re-archiving already-archived notes", async () => {
    const env = createMockEnv([{ path: "Logs/2026-08-01.md" }]);
    const file = env.files.get("Logs/2026-08-01.md");

    // Simulate PreviewSweepModal capturing candidates before another sweep runs
    const staleCandidates = env.service.collectCandidates(NOW);
    assert.equal(staleCandidates.length, 1);

    const first = await env.service.runSweep({ nowMs: NOW });
    assert.equal(first.archived.length, 1);

    // Second sweep with stale candidate list must skip the already-archived file
    const second = await env.service.runSweep({
      files: staleCandidates.map((c) => ({
        file: c.file,
        destinationPath: c.destinationPath,
        ruleId: c.rule ? c.rule.id : null,
      })),
      nowMs: NOW,
    });
    assert.equal(second.archived.length, 0);
    assert.equal(second.failed.length, 0);
    assert.equal(file.path, "Archive/2026/Logs/2026-08-01.md");
    assert.equal(env.frontmatters.get(file.path).archived_from, "Logs");
  });

  it("cancels pending autoWakeOnEdit timer when wakeFile runs manually during debounce window", async () => {
    const env = createMockEnv(
      [
        {
          path: "Archive/2026/Projets/Idea.md",
          frontmatter: { archived_at: "2026-10-01", archived_from: "Projets", tags: ["archived"] },
        },
      ],
      { autoWakeOnEdit: true },
    );
    const file = env.files.get("Archive/2026/Projets/Idea.md");

    env.service.handleModifyForAutoWake(file);
    assert.equal(env.service.wakeTimers.size, 1);

    await env.service.wakeFile(file, { nowMs: NOW });
    assert.equal(env.service.wakeTimers.size, 0);

    await new Promise((r) => setTimeout(r, 30));
    assert.equal(env.plugin.data.history.filter((h) => h.type === "wake").length, 1);
  });
});
