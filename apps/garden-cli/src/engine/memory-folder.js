import { basename, dirname, joinPath, normalizePath } from "../core/index.js";

/**
 * A folder held in memory: the same port as a real folder, for testing the
 * engine with no disk and no editor. `files` maps a path to a string (a note)
 * or bytes; the options set its dates.
 */
export function createMemoryFolder(files = {}, { clock = () => 1_000_000 } = {}) {
  const store = new Map();
  const put = (path, data, mtimeMs, birthMs) =>
    store.set(normalizePath(path), { data, mtimeMs: mtimeMs ?? clock(), birthMs: birthMs ?? mtimeMs ?? clock() });
  for (const [path, v] of Object.entries(files)) {
    if (v && typeof v === "object" && "data" in v) put(path, v.data, v.mtimeMs, v.birthMs);
    else put(path, v);
  }
  const at = (path) => {
    const f = store.get(normalizePath(path));
    if (!f) throw new Error(`No such file: ${path}`);
    return f;
  };
  const bytesOf = (data) => (typeof data === "string" ? new TextEncoder().encode(data) : data);

  return {
    store,
    async list() {
      return [...store.entries()]
        .filter(([p]) => p.endsWith(".md") && !p.startsWith(".garden/"))
        .map(([path, f]) => ({ path, mtimeMs: f.mtimeMs, birthMs: f.birthMs }));
    },
    async read(path) {
      const d = at(path).data;
      return typeof d === "string" ? d : new TextDecoder().decode(d);
    },
    async write(path, text, { mtimeMs } = {}) {
      const old = store.get(normalizePath(path));
      put(path, text, mtimeMs ?? clock(), old?.birthMs);
    },
    async stat(path) {
      const f = at(path);
      const size = typeof f.data === "string" ? new TextEncoder().encode(f.data).length : f.data.length;
      return { mtimeMs: f.mtimeMs, birthMs: f.birthMs, size };
    },
    async readBinary(path) {
      return bytesOf(at(path).data);
    },
    async writeBinary(path, bytes) {
      put(path, bytes);
    },
    async exists(path) {
      return store.has(normalizePath(path));
    },
    /** Next to the note, from the root, then by name anywhere. */
    async findFile(notePath, target) {
      for (const c of [joinPath(dirname(notePath), target), normalizePath(target)]) {
        if (store.has(c) && !c.endsWith(".md")) return c;
      }
      const name = basename(target).toLowerCase();
      for (const p of store.keys()) if (!p.endsWith(".md") && basename(p).toLowerCase() === name) return p;
      return null;
    },
    async backup(path) {
      const f = at(path);
      store.set(joinPath(".garden/backups", path), { ...f });
    },
  };
}
