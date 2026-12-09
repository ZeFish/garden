// The garden's HTTP API, in one place. Both tools use it, so a request is
// written once. Needs only `fetch`, which a terminal and an editor both have.

const MIME = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  svg: "image/svg+xml", avif: "image/avif", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff",
  heic: "image/heic", ico: "image/x-icon", pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4",
  wav: "audio/wav", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", zip: "application/zip",
};

export function createGardenClient({ apiUrl, apiKey, fetchImpl }) {
  const base = String(apiUrl).replace(/\/+$/, "");
  const headers = { "x-api-key": apiKey };
  const call = (...args) => (fetchImpl || globalThis.fetch)(...args);
  const origin = new URL(base).origin;

  async function json(path, { method = "GET" } = {}) {
    const res = await call(`${base}${path}`, { method, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`${method} ${path} failed (${res.status}): ${data.error || res.statusText}`);
    }
    return data;
  }

  return {
    origin,

    /** Every note online, with its identity, hash, dates and the front matter the garden owns. */
    async index({ content = false } = {}) {
      const res = await call(`${base}/publish${content ? "?includeContent=true" : ""}`, { headers });
      if (!res.ok) throw new Error(`Could not read the online index (${res.status}). Nothing was changed.`);
      const data = await res.json().catch(() => ({}));
      return Array.isArray(data.notes) ? data.notes : [];
    },

    getNote: (slug) => json(`/publish/${encodeURIComponent(slug)}`),
    me: () => json("/me"),

    async putNote(slug, body) {
      const res = await call(`${base}/publish/${encodeURIComponent(slug)}`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: res.status, ok: res.ok, statusText: res.statusText, data: await res.json().catch(() => ({})) };
    },

    /** The address (/cdn/…) of a file the garden already holds, or null. */
    async checkAttachment(sha, ext) {
      const res = await call(`${base}/publish/attachment?hash=${sha}&ext=${ext}`, { headers });
      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      return data.exists && data.url ? data.url : null;
    },

    /** Put a file on the garden; returns its address (/cdn/…). */
    async uploadAttachment({ bytes, name, ext, slug }) {
      const form = new FormData();
      form.append("file", new Blob([bytes], { type: MIME[ext] || "application/octet-stream" }), name);
      if (slug) form.append("slug", slug);
      const res = await call(`${base}/publish/attachment`, { method: "POST", headers, body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(`Could not upload ${name} (${res.status}): ${data.error || res.statusText}`);
      }
      return data.url;
    },

    async downloadAttachment(url) {
      const full = /^https?:/i.test(url) ? url : origin + url;
      const res = await call(full, { headers });
      if (!res.ok) throw new Error(`Could not download ${full} (${res.status})`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}
