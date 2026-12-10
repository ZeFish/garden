import { sha256 } from "../src/engine/hash.js";

const enc = (s) => new TextEncoder().encode(s);

/** A garden in memory with the same surface as the HTTP client. */
export function createFakeGarden({ domain = "https://standard.garden/@f" } = {}) {
  const notes = new Map(); // slug -> note
  const files = new Map(); // "<sha>.<ext>" -> bytes
  let n = 0;
  const frontmatterOf = (slug, nano) => ({ "garden-url": `${domain}/${slug}`, "garden-short": `https://stnd.gd/${nano}` });
  const g = {
    notes,
    files,
    origin: "https://standard.garden",
    puts: [],
    tombstones: [], // what the author deleted online: [{ slug, nano_id, deleted_at }]
    async deleted() {
      return g.tombstones;
    },
    domain,
    async index({ content = false } = {}) {
      return [...notes.values()].map((x) => ({
        slug: x.slug === "~root" ? "" : x.slug,
        title: x.title,
        hash: x.hash,
        updated_at: x.updated_at,
        nano_id: x.nano_id,
        frontmatter: frontmatterOf(x.slug, x.nano_id),
        ...(content ? { content: x.content } : {}),
      }));
    },
    async getNote(slug) {
      const x = notes.get(slug);
      if (!x) throw new Error(`GET /publish/${slug} failed (404): Note not found`);
      return { content: x.content, updated_at: x.updated_at, hash: x.hash };
    },
    async putNote(slug, body) {
      g.puts.push({ slug, body });
      const old = notes.get(slug);
      if (old && body.base_hash && !body.force && old.hash !== body.base_hash) {
        return { status: 409, ok: false, statusText: "Conflict", data: { code: "stale" } };
      }
      const nano = old?.nano_id || `n${++n}`;
      const hash = await sha256(enc(body.content));
      notes.set(slug, { slug, title: body.title, content: body.content, hash, updated_at: body.updated_at, nano_id: nano });
      return { status: 200, ok: true, data: { success: true, url: `${domain}/${slug}`, slug, nano_id: nano, frontmatter: frontmatterOf(slug, nano), hash } };
    },
    removed: [],
    async removeNote(slug) {
      const x = notes.get(slug);
      g.removed.push(slug);
      if (!x) return { status: 404, gone: true };
      notes.delete(slug);
      g.tombstones.push({ slug, nano_id: x.nano_id, deleted_at: new Date().toISOString() });
      return { status: 200, gone: false };
    },
    async checkAttachment(sha, ext) {
      return files.has(`${sha}.${ext}`) ? `/cdn/u/attachments/${sha}.${ext}` : null;
    },
    async uploadAttachment({ bytes, ext }) {
      const sha = await sha256(bytes);
      files.set(`${sha}.${ext}`, bytes);
      return `/cdn/u/attachments/${sha}.${ext}`;
    },
    async downloadAttachment(url) {
      const key = url.split("/attachments/")[1].split(/[?#]/)[0];
      if (!files.has(key)) throw new Error(`Could not download ${url} (404)`);
      return files.get(key);
    },
  };
  return g;
}

export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const T0 = Date.parse("2026-12-01T10:00:00Z");
export const MIN = 60 * 1000;
export const fmt = (ms) => {
  const d = new Date(ms);
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
/** A publishing note, with the dates a tool would have written. */
export const note = (title, body = "", extra = "", ms = T0) =>
  `---\ntitle: ${title}\npublish: true\nvisibility: public\ncreated: ${fmt(ms)}\nmodified: ${fmt(ms)}\n${extra}---\n\n${body}\n`;
