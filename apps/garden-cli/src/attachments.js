import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import {
  embedAt,
  findAttachments,
  hostedHash,
  isLocalTarget,
  mapFrontmatterFiles,
  replaceAttachments,
} from "./core/index.js";

// The shell around the core's attachment rules: find a note's files on disk,
// hash them, put them on the garden, and bring hosted ones down. The garden
// names a file by the SHA-256 of its bytes, so sending the same file twice is
// free and nothing has to be remembered between runs.

const SKIP_DIRS = new Set([".git", "node_modules", ".trash", ".garden"]);
const MIME = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  svg: "image/svg+xml", avif: "image/avif", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff",
  heic: "image/heic", pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", zip: "application/zip",
};

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Finds a note's attachments on disk, and hashes them (once per file and date). */
export function createResolver(root) {
  let byName = null;
  const hashes = new Map();

  function index() {
    if (byName) return byName;
    byName = new Map();
    (function walk(dir) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile() && !entry.name.endsWith(".md")) {
          const key = entry.name.toLowerCase();
          if (!byName.has(key)) byName.set(key, full);
        }
      }
    })(root);
    return byName;
  }

  /** The file a reference means: next to the note, from the folder root, or by name anywhere under it. */
  function resolveFile(notePath, target) {
    for (const candidate of [resolve(dirname(notePath), target), resolve(root, target)]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
    return index().get(basename(target).toLowerCase()) || null;
  }

  function hashFile(path) {
    const st = statSync(path);
    const known = hashes.get(path);
    if (known && known.mtimeMs === st.mtimeMs && known.size === st.size) return known.sha;
    const sha = sha256(readFileSync(path));
    hashes.set(path, { mtimeMs: st.mtimeMs, size: st.size, sha });
    return sha;
  }

  return { resolveFile, hashFile };
}

/**
 * What a note's local attachments are: { key(ref) -> sha | null, missing: [target] }.
 * `key` is what the core needs to compare; `missing` is what could not be found.
 */
export function inspectAttachments(content, notePath, resolver) {
  const missing = [];
  const shas = new Map();
  for (const ref of findAttachments(content)) {
    if (!isLocalTarget(ref.target)) continue;
    const file = resolver.resolveFile(notePath, ref.target);
    if (!file) missing.push(ref.target);
    else shas.set(ref.raw, resolver.hashFile(file));
  }
  mapFrontmatterFiles(content, (f) => {
    if (!isLocalTarget(f.target)) return null;
    const file = resolver.resolveFile(notePath, f.target);
    if (!file) missing.push(f.target);
    else shas.set(f.value, resolver.hashFile(file));
    return null;
  });
  return { key: (ref) => shas.get(ref.raw) ?? null, missing };
}

/** Puts a file on the garden; returns its address on the garden (/cdn/…). */
async function hostFile({ apiUrl, apiKey, file, sha, slug }) {
  const ext = (extname(file).slice(1) || "bin").toLowerCase();
  const check = await fetch(`${apiUrl}/publish/attachment?hash=${sha}&ext=${ext}`, {
    headers: { "x-api-key": apiKey },
  });
  if (check.ok) {
    const data = await check.json().catch(() => ({}));
    if (data.exists && data.url) return data.url;
  }
  const form = new FormData();
  form.append("file", new Blob([readFileSync(file)], { type: MIME[ext] || "application/octet-stream" }), basename(file));
  if (slug) form.append("slug", slug);
  const res = await fetch(`${apiUrl}/publish/attachment`, { method: "POST", headers: { "x-api-key": apiKey }, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    throw new Error(`Could not upload ${basename(file)} (${res.status}): ${data.error || res.statusText}`);
  }
  return data.url;
}

/**
 * The copy of a note to send: every local attachment replaced by its hosted
 * address. The file on disk is not touched. Returns { content, missing, uploaded }.
 */
export async function hostAttachments(content, { notePath, resolver, apiUrl, apiKey, slug }) {
  const origin = new URL(apiUrl).origin;
  const refs = findAttachments(content).filter((r) => isLocalTarget(r.target));
  const urls = new Map();
  const fmUrls = new Map();
  const missing = [];
  // Front matter values that name a file (garden-favicon, garden-brand…): the
  // copy we send carries the garden's own address, as the server expects.
  mapFrontmatterFiles(content, (f) => {
    if (!isLocalTarget(f.target) || fmUrls.has(f.value) || missing.includes(f.target)) return null;
    const file = resolver.resolveFile(notePath, f.target);
    if (file) fmUrls.set(f.value, { file });
    else missing.push(f.target);
    return null;
  });
  for (const [value, entry] of fmUrls) {
    entry.url = await hostFile({ apiUrl, apiKey, file: entry.file, sha: resolver.hashFile(entry.file), slug });
    fmUrls.set(value, entry);
  }
  for (const ref of refs) {
    if (urls.has(ref.raw) || missing.includes(ref.target)) continue;
    const file = resolver.resolveFile(notePath, ref.target);
    if (!file) {
      missing.push(ref.target);
      continue;
    }
    urls.set(ref.raw, origin + (await hostFile({ apiUrl, apiKey, file, sha: resolver.hashFile(file), slug })));
  }
  if (missing.length) return { content, missing, uploaded: 0 };
  const framed = mapFrontmatterFiles(content, (f) => fmUrls.get(f.value)?.url ?? null);
  const out = replaceAttachments(framed, (ref) => (urls.has(ref.raw) ? embedAt(ref, urls.get(ref.raw)) : null));
  return { content: out, missing, uploaded: urls.size + fmUrls.size };
}

const safeName = (s) => s.replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/\s+/g, " ").trim();

/**
 * Bring a note's hosted attachments down into a folder, and point the note at
 * the local copies (relative paths). A file already there with the same content
 * is reused; a different file with the same name gets the hash in its name.
 */
export async function localizeAttachments(content, { notePath, folder, apiUrl, apiKey }) {
  const origin = new URL(apiUrl).origin;
  const bySha = new Map(); // one file per content, however many references
  let downloaded = 0;

  // Brings one hosted file down (once) and returns its path relative to the note.
  async function bring(target, label) {
    const sha = hostedHash(target);
    if (bySha.has(sha)) return bySha.get(sha);
    const ext = target.match(/\.([A-Za-z0-9]+)(?:[?#].*)?$/)[1].toLowerCase();
    const url = /^https?:/i.test(target) ? target : origin + target;
    let name = label && safeName(label) ? `${safeName(label)}.${ext}` : `${sha.slice(0, 8)}.${ext}`;
    let path = join(folder, name);
    if (existsSync(path) && sha256(readFileSync(path)) !== sha) {
      name = `${name.replace(/\.[^.]+$/, "")}-${sha.slice(0, 8)}.${ext}`;
      path = join(folder, name);
    }
    if (!existsSync(path)) {
      const res = await fetch(url, { headers: { "x-api-key": apiKey } });
      if (!res.ok) throw new Error(`Could not download ${url} (${res.status})`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (sha256(bytes) !== sha) throw new Error(`${url} does not match its address; not saved`);
      mkdirSync(folder, { recursive: true });
      writeFileSync(path, bytes);
      downloaded++;
    }
    const rel = relative(dirname(notePath), path).split("\\").join("/");
    bySha.set(sha, rel);
    return rel;
  }

  const done = new Map();
  for (const ref of findAttachments(content).filter((r) => hostedHash(r.target))) {
    if (!done.has(ref.raw)) done.set(ref.raw, await bring(ref.target, ref.alt));
  }
  // Front matter values that name a hosted file (garden-favicon…) come down too.
  const fmDone = new Map();
  const fmHosted = [];
  mapFrontmatterFiles(content, (f) => {
    if (hostedHash(f.target) !== null) fmHosted.push(f);
    return null;
  });
  for (const f of fmHosted) {
    if (!fmDone.has(f.value)) fmDone.set(f.value, await bring(f.target, f.key.replace(/^garden-/, "")));
  }

  const framed = mapFrontmatterFiles(content, (f) => (fmDone.has(f.value) ? `./${fmDone.get(f.value)}` : null));
  const out = replaceAttachments(framed, (ref) => {
    const rel = done.get(ref.raw);
    if (!rel) return null;
    return `${ref.kind === "link" ? "" : "!"}[${ref.alt || ""}](${encodeURI(rel)})`;
  });
  return { content: out, downloaded };
}
