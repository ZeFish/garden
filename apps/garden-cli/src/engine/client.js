// The garden's HTTP API, in one place. Both tools use it, so a request is
// written once. Needs only `fetch`, which a terminal and an editor both have.

const MIME = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  svg: "image/svg+xml", avif: "image/avif", bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff",
  heic: "image/heic", ico: "image/x-icon", pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4",
  wav: "audio/wav", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", zip: "application/zip",
};

// An address can hold slashes ("5-reference/overview"): encode each part, or
// the slash becomes %2F and the garden does not find the note.
const slugPath = (slug) => String(slug).split("/").map(encodeURIComponent).join("/");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * `pace` (ms between two writes) keeps a bulk run under the garden's rate limit
 * (about 60 writes a minute, 30 uploads); `retries` waits out a 429 or a
 * transient 5xx. Both default to what a real run needs; tests set them to 0.
 */
export function createGardenClient({ apiUrl, apiKey, fetchImpl, pace = { write: 1100, upload: 2000 }, retries = 3 }) {
  const base = String(apiUrl).replace(/\/+$/, "");
  const headers = { "x-api-key": apiKey };
  const last = { write: 0, upload: 0 };
  async function paced(kind) {
    const wait = (pace?.[kind] || 0) - (Date.now() - last[kind]);
    if (wait > 0) await sleep(wait);
    last[kind] = Date.now();
  }
  async function call(url, init = {}, kind = null) {
    for (let attempt = 0; ; attempt++) {
      if (kind) await paced(kind);
      const res = await (fetchImpl || globalThis.fetch)(url, init);
      const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
      if (!retryable || attempt >= retries) return res;
      const after = Number(res.headers?.get?.("retry-after"));
      await sleep(Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 30000) : 1000 * 2 ** attempt);
    }
  }
  const origin = new URL(base).origin;

  async function json(path, { method = "GET" } = {}) {
    const res = await call(`${base}${path}`, { method, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`${method} ${path} failed (${res.status}): ${data.error || res.statusText}`);
    }
    return data;
  }

  let tombstones = []; // what the last index said the author deleted

  return {
    origin,

    /**
     * Every note online, with its identity, hash, dates and the front matter the
     * garden owns. The same answer says what the author deleted and the garden
     * still keeps; `deleted()` returns that of the last call (one request, not two).
     */
    async index({ content = false } = {}) {
      const res = await call(`${base}/publish?includeDeleted=true${content ? "&includeContent=true" : ""}`, { headers });
      if (!res.ok) throw new Error(`Could not read the online index (${res.status}). Nothing was changed.`);
      const data = await res.json().catch(() => ({}));
      tombstones = Array.isArray(data.deleted) ? data.deleted : []; // an older server has none
      return Array.isArray(data.notes) ? data.notes : [];
    },

    /** What the author deleted and the garden still keeps: [{ slug, nano_id, deleted_at }]. */
    async deleted() {
      return tombstones;
    },

    getNote: (slug) => json(`/publish/${slugPath(slug)}`),
    me: () => json("/me"),

    async putNote(slug, body) {
      const res = await call(`${base}/publish/${slugPath(slug)}`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }, "write");
      return { status: res.status, ok: res.ok, statusText: res.statusText, data: await res.json().catch(() => ({})) };
    },

    /** Take a note offline. The garden keeps it 30 days. A note already gone (404) is fine. */
    async removeNote(slug) {
      const res = await call(`${base}/publish/${slugPath(slug)}`, { method: "DELETE", headers }, "write");
      const data = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 404) {
        throw new Error(`Could not take ${slug} offline (${res.status}): ${data.error || res.statusText}`);
      }
      return { status: res.status, gone: res.status === 404 };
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
      // The multipart body is built by hand: an ArrayBuffer goes through fetch and
      // through an editor's own request function alike, which FormData does not.
      const boundary = `----garden${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      const enc = new TextEncoder();
      const parts = [
        enc.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name.replace(/"/g, "")}"\r\nContent-Type: ${MIME[ext] || "application/octet-stream"}\r\n\r\n`,
        ),
        bytes,
        enc.encode(
          `\r\n${slug ? `--${boundary}\r\nContent-Disposition: form-data; name="slug"\r\n\r\n${slug}\r\n` : ""}--${boundary}--`,
        ),
      ];
      const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const part of parts) {
        body.set(part, at);
        at += part.length;
      }
      const res = await call(
        `${base}/publish/attachment`,
        { method: "POST", headers: { ...headers, "Content-Type": `multipart/form-data; boundary=${boundary}` }, body: body.buffer },
        "upload",
      );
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
      // fetch gives a function, an editor's request function a plain ArrayBuffer.
      return new Uint8Array(typeof res.arrayBuffer === "function" ? await res.arrayBuffer() : res.arrayBuffer);
    },
  };
}
