import {
  basename,
  dirname,
  embedAt,
  findAttachments,
  hostedHash,
  isLocalTarget,
  joinPath,
  mapFrontmatterFiles,
  relativePath,
  replaceAttachments,
} from "../core/index.js";
import { sha256 } from "./hash.js";

// The files a note embeds, for any folder. The garden names a hosted file by the
// SHA-256 of its bytes, so sending the same file twice is free and nothing has to
// be remembered between runs.

/** A moment written as the editor's format (YY, MM, DD, HH, mm), e.g. "261209_1539". */
export function formatStamp(format, date) {
  const two = (n) => String(n).padStart(2, "0");
  return format
    .replace(/YYYY/g, String(date.getFullYear()))
    .replace(/YY/g, two(date.getFullYear() % 100))
    .replace(/MM/g, two(date.getMonth() + 1))
    .replace(/DD/g, two(date.getDate()))
    .replace(/HH/g, two(date.getHours()))
    .replace(/mm/g, two(date.getMinutes()));
}

const safeName = (s) => s.replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/\s+/g, " ").trim();

export function createAttachments({ folder, garden }) {
  const hashes = new Map();

  async function hashOf(path) {
    const st = await folder.stat(path);
    const known = hashes.get(path);
    if (known && known.mtimeMs === st.mtimeMs && known.size === st.size) return known.sha;
    const sha = await sha256(await folder.readBinary(path));
    hashes.set(path, { mtimeMs: st.mtimeMs, size: st.size, sha });
    return sha;
  }

  /** Every file reference of a note that points at this folder: in the text and in the front matter. */
  function localRefs(content) {
    const text = findAttachments(content)
      .filter((r) => isLocalTarget(r.target))
      .map((r) => ({ id: r.raw, target: r.target, soft: r.kind === "wikilink" }));
    const front = [];
    mapFrontmatterFiles(content, (f) => {
      if (isLocalTarget(f.target)) front.push({ id: f.value, target: f.target });
      return null;
    });
    return { text, front };
  }

  /** What the note's files are: { key(ref) -> sha | null, missing: [target] }. */
  async function inspect(content, notePath) {
    const { text, front } = localRefs(content);
    const shas = new Map();
    const missing = [];
    for (const ref of [...text, ...front]) {
      if (shas.has(ref.id) || missing.includes(ref.target)) continue;
      const file = await folder.findFile(notePath, ref.target);
      // A plain link to a name that is no file is a link to a note: left alone.
      if (!file) {
        if (!ref.soft) missing.push(ref.target);
      } else shas.set(ref.id, await hashOf(file));
    }
    return { key: (ref) => shas.get(ref.raw) ?? null, missing };
  }

  async function hostOne(file, slug) {
    const sha = await hashOf(file);
    const ext = (file.split(".").pop() || "bin").toLowerCase();
    return (
      (await garden.checkAttachment(sha, ext)) ||
      (await garden.uploadAttachment({ bytes: await folder.readBinary(file), name: basename(file), ext, slug }))
    );
  }

  /**
   * The copy of a note to send: every local file replaced by its hosted address.
   * The file in the folder is not touched. Returns { content, missing, uploaded }.
   */
  async function host(content, notePath, slug) {
    const { text, front } = localRefs(content);
    const addresses = new Map(); // id -> /cdn/ path
    const missing = [];
    for (const ref of [...text, ...front]) {
      if (addresses.has(ref.id) || missing.includes(ref.target)) continue;
      const file = await folder.findFile(notePath, ref.target);
      if (!file) {
        if (!ref.soft) missing.push(ref.target);
      } else addresses.set(ref.id, await hostOne(file, slug));
    }
    if (missing.length) return { content, missing, uploaded: 0 };
    const framed = mapFrontmatterFiles(content, (f) => addresses.get(f.value) ?? null);
    const out = replaceAttachments(framed, (ref) =>
      addresses.has(ref.raw) ? embedAt(ref, garden.origin + addresses.get(ref.raw)) : null,
    );
    return { content: out, missing, uploaded: addresses.size };
  }

  /**
   * Bring a note's hosted files down into `dir`, and point the note at the
   * local copies. A file already there with the same content is reused; a
   * different file with the same name gets the hash in its name. `prefix`
   * (the editor's date stamp, e.g. "261209_1539_") starts each new name.
   */
  async function localize(content, notePath, dir, { prefix = "" } = {}) {
    const bySha = new Map(); // one file per content, however many references
    const failed = []; // files that could not come down: their link stays as the garden has it
    let downloaded = 0;

    async function bring(target, label) {
      const sha = hostedHash(target);
      if (bySha.has(sha)) return bySha.get(sha);
      const ext = target.match(/\.([A-Za-z0-9]+)(?:[?#].*)?$/)[1].toLowerCase();
      let name = `${prefix}${label && safeName(label) ? `${safeName(label)}.${ext}` : `${sha.slice(0, 8)}.${ext}`}`;
      let path = joinPath(dir, name);
      if ((await folder.exists(path)) && (await sha256(await folder.readBinary(path))) !== sha) {
        name = `${name.replace(/\.[^.]+$/, "")}-${sha.slice(0, 8)}.${ext}`;
        path = joinPath(dir, name);
      }
      if (!(await folder.exists(path))) {
        const bytes = await garden.downloadAttachment(target);
        if ((await sha256(bytes)) !== sha) throw new Error(`${target} does not match its address; not saved`);
        await folder.writeBinary(path, bytes);
        downloaded++;
      }
      const rel = relativePath(dirname(notePath), path);
      bySha.set(sha, rel);
      return rel;
    }

    // A file that cannot be had (a protected note's files are only served by a
    // signed address, a file may be gone) must not lose the note's text: the
    // note comes down with that link as it is online, and the failure is reported.
    const tryBring = async (target, label) => {
      try {
        return await bring(target, label);
      } catch (err) {
        failed.push({ target, error: err.message });
        return null;
      }
    };

    const done = new Map();
    for (const ref of findAttachments(content).filter((r) => hostedHash(r.target))) {
      if (!done.has(ref.raw)) done.set(ref.raw, await tryBring(ref.target, ref.alt));
    }
    const fmHosted = [];
    mapFrontmatterFiles(content, (f) => {
      if (hostedHash(f.target) !== null) fmHosted.push(f);
      return null;
    });
    const fmDone = new Map();
    for (const f of fmHosted) {
      if (!fmDone.has(f.value)) fmDone.set(f.value, await tryBring(f.target, f.key.replace(/^garden-/, "")));
    }
    const framed = mapFrontmatterFiles(content, (f) => (fmDone.get(f.value) ? `./${fmDone.get(f.value)}` : null));
    const out = replaceAttachments(framed, (ref) => {
      const rel = done.get(ref.raw);
      if (!rel) return null;
      return `${ref.kind === "link" ? "" : "!"}[${ref.alt || ""}](${encodeURI(rel)})`;
    });
    return { content: out, downloaded, failed };
  }

  return { inspect, host, localize };
}
