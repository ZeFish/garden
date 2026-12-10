import {
  copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

// The folder port for a folder on disk. The engine sees paths relative to the
// folder, with "/", and never touches the disk itself.

const SKIP_DIRS = new Set([".git", "node_modules", ".trash", ".garden"]);
const slash = (p) => p.split("\\").join("/");

export function createNodeFolder(rootDir) {
  const root = resolve(rootDir);
  const abs = (p) => resolve(root, p);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  let byName = null;

  function walk(visit) {
    (function go(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) go(full);
        else if (entry.isFile()) visit(full, entry.name);
      }
    })(root);
  }

  const nameIndex = () => {
    if (byName) return byName;
    byName = new Map();
    walk((full, name) => {
      if (!name.endsWith(".md") && !byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), full);
    });
    return byName;
  };

  return {
    root,
    async list() {
      const out = [];
      walk((full, name) => {
        if (!name.endsWith(".md")) return;
        const st = statSync(full);
        out.push({ path: slash(relative(root, full)), mtimeMs: st.mtimeMs, birthMs: st.birthtimeMs || st.mtimeMs });
      });
      return out;
    },
    async read(path) {
      return readFileSync(abs(path), "utf8");
    },
    async write(path, text, { mtimeMs } = {}) {
      mkdirSync(dirname(abs(path)), { recursive: true });
      writeFileSync(abs(path), text, "utf8");
      if (Number.isFinite(mtimeMs)) utimesSync(abs(path), new Date(mtimeMs), new Date(mtimeMs));
    },
    async stat(path) {
      const st = statSync(abs(path));
      return { mtimeMs: st.mtimeMs, birthMs: st.birthtimeMs || st.mtimeMs, size: st.size };
    },
    async readBinary(path) {
      return new Uint8Array(readFileSync(abs(path)));
    },
    async writeBinary(path, bytes) {
      mkdirSync(dirname(abs(path)), { recursive: true });
      writeFileSync(abs(path), bytes);
    },
    async exists(path) {
      return existsSync(abs(path));
    },
    /** Next to the note, from the folder root, then by name anywhere under it. */
    async findFile(notePath, target) {
      for (const c of [resolve(dirname(abs(notePath)), target), resolve(root, target)]) {
        if (existsSync(c) && statSync(c).isFile()) return slash(relative(root, c));
      }
      const found = nameIndex().get(basename(target).toLowerCase());
      return found ? slash(relative(root, found)) : null;
    },
    /**
     * Where this folder keeps its files, and how it names them: `.garden/config.json`,
     * { "attachments": { "dir": "Media/files", "stamp": "YYMMDD_HHmm" } }, written by
     * the tool that manages the folder (an editor plugin, or by hand). Nothing set:
     * { dir: null, stamp: null }, and the engine falls back to a plain `attachments` folder.
     */
    async attachmentSettings() {
      let conf = null;
      try {
        conf = JSON.parse(readFileSync(join(root, ".garden", "config.json"), "utf8"))?.attachments;
      } catch {
        /* no settings */
      }
      const dir =
        typeof conf?.dir === "string" && conf.dir.trim() && !conf.dir.startsWith(".")
          ? conf.dir.replace(/^\/+|\/+$/g, "")
          : null;
      const stamp = typeof conf?.stamp === "string" && conf.stamp.trim() ? conf.stamp : null;
      return { dir, stamp };
    },
    /** Keep the version a pull replaces. */
    async backup(path) {
      const to = join(root, ".garden", "backups", stamp, path);
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(abs(path), to);
    },
  };
}
