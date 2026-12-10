const core = require("../../core.js");

// The folder port of the sync engine, for an Obsidian vault. The engine sees
// paths relative to the vault, with "/", and never calls Obsidian itself.

// Where the vault keeps its files and how the Chisel plugin names them: what a
// note's pictures should look like when they come down from the garden.
function attachmentSettings(app) {
  const configured = app.vault.getConfig?.("attachmentFolderPath");
  const dir =
    typeof configured === "string" && configured.trim() && !configured.startsWith(".") && configured !== "/"
      ? configured.replace(/^\/+|\/+$/g, "")
      : null;
  const media = app.plugins?.plugins?.["standard-chisel"]?.settings?.mediaManager;
  const stamp = media?.enableSmartRename && typeof media.timestampFormat === "string" ? media.timestampFormat : null;
  return { dir, stamp };
}

// The command line tool reads the same settings from `.garden/config.json`, so
// the two keep the same folder tidy.
async function mirrorSettings(app) {
  const wanted = JSON.stringify({ attachments: attachmentSettings(app) }, null, 2) + "\n";
  const path = ".garden/config.json";
  const adapter = app.vault.adapter;
  if ((await adapter.exists(path)) && (await adapter.read(path)) === wanted) return;
  if (!(await adapter.exists(".garden"))) await adapter.mkdir(".garden");
  await adapter.write(path, wanted);
}

function createObsidianFolder(app, { listNotes }) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = (path) => app.vault.getFileByPath(core.normalizePath(path));
  const need = (path) => {
    const f = file(path);
    if (!f) throw new Error(`No such file: ${path}`);
    return f;
  };
  const times = (mtimeMs) => (Number.isFinite(mtimeMs) ? { mtime: mtimeMs } : undefined);

  async function ensureFolder(path) {
    const dir = core.dirname(core.normalizePath(path));
    if (!dir || app.vault.getAbstractFileByPath(dir)) return;
    await ensureFolder(dir);
    await app.vault.createFolder(dir);
  }

  return {
    attachmentSettings: async () => attachmentSettings(app),
    async list() {
      return listNotes().map((f) => ({ path: f.path, mtimeMs: f.stat.mtime, birthMs: f.stat.ctime }));
    },
    // Obsidian keeps the notes in memory and updates that copy on every write.
    async read(path) {
      return app.vault.cachedRead(need(path));
    },
    async write(path, text, { mtimeMs } = {}) {
      const existing = file(path);
      if (existing) return app.vault.modify(existing, text, times(mtimeMs));
      await ensureFolder(path);
      await app.vault.create(core.normalizePath(path), text, times(mtimeMs));
    },
    async stat(path) {
      const f = need(path);
      return { mtimeMs: f.stat.mtime, birthMs: f.stat.ctime, size: f.stat.size };
    },
    async readBinary(path) {
      return new Uint8Array(await app.vault.readBinary(need(path)));
    },
    async writeBinary(path, bytes) {
      const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const existing = file(path);
      if (existing) return app.vault.modifyBinary(existing, data);
      await ensureFolder(path);
      await app.vault.createBinary(core.normalizePath(path), data);
    },
    async exists(path) {
      return !!app.vault.getAbstractFileByPath(core.normalizePath(path));
    },
    /** Next to the note, from the vault root, then the way a link finds it. */
    async findFile(notePath, target) {
      const name = target.split("#")[0];
      for (const candidate of [core.joinPath(core.dirname(notePath), name), core.normalizePath(name)]) {
        if (file(candidate)) return candidate;
      }
      const found =
        app.metadataCache.getFirstLinkpathDest(name, notePath) ||
        app.metadataCache.getFirstLinkpathDest(core.basename(name), notePath);
      return found ? found.path : null;
    },
    /** Keep the version a pull replaces, in a hidden folder Obsidian does not index. */
    async backup(path) {
      const to = core.joinPath(".garden", "backups", stamp, path);
      const dir = core.dirname(to);
      if (!(await app.vault.adapter.exists(dir))) await app.vault.adapter.mkdir(dir);
      await app.vault.adapter.write(to, await app.vault.read(need(path)));
    },
  };
}

module.exports = { createObsidianFolder, attachmentSettings, mirrorSettings };
