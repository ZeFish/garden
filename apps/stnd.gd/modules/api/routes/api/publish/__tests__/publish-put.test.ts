import { describe, it, expect, vi, beforeEach } from "vitest";

// The PUT route is the one door every client (Obsidian plugin, future
// `stnd sync`) goes through. These tests pin the three ways it used to lie:
//   - an address held by another note answered 200 and kept the old slug;
//   - any note slugging to "index" could set or UNLINK the author's domain;
//   - a blank `permalink: ""` resolved to the root note.

const author = vi.hoisted(() => ({
  removeCustomDomain: vi.fn(),
  setCustomDomain: vi.fn(),
  verifyCustomDomain: vi.fn(),
}));
const user = vi.hoisted(() => ({
  id: "u1",
  username: "francis",
  role: "user",
  tier: "free",
  custom_domain: "francisfontaine.com",
}));
const noteApi = vi.hoisted(() => ({
  load: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@stnd/log", () => ({
  default: () => ({ info() {}, warn() {}, error() {} }),
}));
vi.mock("@stnd/server/cors", () => ({ getCorsHeaders: () => ({}) }));
vi.mock("../../../../rate-limit", () => ({ rateLimit: async () => null }));
vi.mock("@modules/core/models/Author", () => {
  class Author {
    static resolveApiKey = async () => user;
    static getNoteUrl = (_u: any, slug: string) => `https://stnd.gd/${slug}`;
    static isNotePersonalToOwnDomain = () => false;
    removeCustomDomain = author.removeCustomDomain;
    setCustomDomain = author.setCustomDomain;
    verifyCustomDomain = author.verifyCustomDomain;
  }
  return { default: Author };
});
vi.mock("@modules/core/models/User", () => ({
  default: class User {
    constructor(public raw: any) {}
  },
}));
// The tombstone's own queries are tested on a real database (note-tombstone.test.ts);
// here the route only has to ask it to restore, and the fake databases below answer
// the other queries only.
const tomb = vi.hoisted(() => ({ restoreDeleted: vi.fn(async () => null as string | null) }));
vi.mock("@modules/core/models/noteTombstone", () => ({ restoreDeleted: tomb.restoreDeleted }));
vi.mock("@modules/core/models/Note", async () => {
  const { resolveFrontmatterSlug } = await import("../../../../../core/models/note/metadata");
  return { Note: { ...noteApi, resolveFrontmatterSlug } };
});

import { PUT } from "../[slug]";

function ctx(slug: string, body: any, db: any) {
  return {
    params: { slug },
    request: new Request("http://x/api/publish/" + slug, {
      method: "PUT",
      headers: { "x-api-key": "k" },
      body: JSON.stringify(body),
    }),
    locals: { root: { db, waitUntil() {}, user: null } },
  };
}

const noDb = { prepare: () => ({ bind: () => ({ first: async () => null }) }) };
const holderDb = {
  prepare: () => ({ bind: () => ({ first: async () => ({ nano_id: "OTHER" }) }) }),
};

beforeEach(() => {
  vi.clearAllMocks();
  user.custom_domain = "francisfontaine.com"; // the route clears it on unlink: reset per test
  noteApi.create.mockResolvedValue({ raw: { nano_id: "N1", slug: "created" } });
  noteApi.update.mockResolvedValue({ raw: { nano_id: "N1", slug: "kept" } });
});

describe("PUT /api/publish/:slug", () => {
  it("answers 409 when the address belongs to another note, and does not update", async () => {
    // The note is found by its nano_id (copied in the front matter of a duplicate)…
    noteApi.load.mockResolvedValue({ raw: { nano_id: "N1", owner_id: "u1", slug: "original" } });
    // …and the slug the file asks for is held by a different note.
    const res = await PUT(
      ctx("taken", { content: "---\npermalink: taken\n---\nbody", title: "T", nano_id: "N1abcde" }, holderDb),
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe("slug_taken");
    expect(body.slug).toBe("taken");
    expect(body.current_slug).toBe("original");
    expect(noteApi.update).not.toHaveBeenCalled();
  });

  it("updates normally when the new address is free", async () => {
    noteApi.load.mockResolvedValue({ raw: { nano_id: "N1", owner_id: "u1", slug: "old" } });
    const res = await PUT(ctx("fresh", { content: "---\npermalink: fresh\n---\nbody", title: "T", nano_id: "N1abcde" }, noDb));
    expect(res.status).toBe(200);
    expect(noteApi.update).toHaveBeenCalledOnce();
  });

  it("does not unlink the author's domain when a folder's index.md is published", async () => {
    noteApi.load.mockResolvedValue(null);
    const res = await PUT(ctx("index", { content: "# Index of a folder", title: "index" }, noDb));
    expect(res.status).toBe(201);
    expect(author.removeCustomDomain).not.toHaveBeenCalled();
    expect(author.setCustomDomain).not.toHaveBeenCalled();
  });

  it("still lets the real root note (permalink: /) drive the domain", async () => {
    noteApi.load.mockResolvedValue(null);
    await PUT(ctx("~root", { content: "---\npermalink: /\n---\nhome", title: "index" }, noDb));
    expect(author.removeCustomDomain).toHaveBeenCalledOnce(); // no `garden-domain` → unlinked, as designed
  });

  it("treats a blank `permalink: \"\"` as no permalink, never as the root note", async () => {
    noteApi.load.mockResolvedValue(null);
    await PUT(ctx("my-note", { content: '---\npermalink: ""\n---\nbody', title: "My note" }, noDb));
    expect(noteApi.create).toHaveBeenCalledOnce();
    expect(noteApi.create.mock.calls[0][1].slug).toBe("my-note");
    expect(author.removeCustomDomain).not.toHaveBeenCalled();
  });

  it("refuses a permalink that is not a valid address (422), without creating anything", async () => {
    noteApi.load.mockResolvedValue(null);
    for (const bad of ["../etc", "a//b", "what?", "a#b", "100%", "a\\\\b"]) {
      const res = await PUT(ctx("x", { content: `---\npermalink: "${bad}"\n---\nbody`, title: "T" }, noDb));
      expect(res.status, bad).toBe(422);
      expect((await res.json()).code).toBe("invalid_permalink");
    }
    expect(noteApi.create).not.toHaveBeenCalled();
  });

  it("does not judge a note already online under an older, looser address", async () => {
    // slug unchanged → grandfathered, even though it would be refused as a new address
    noteApi.load.mockResolvedValue({ raw: { nano_id: "N1", owner_id: "u1", slug: "old%20page" } });
    const res = await PUT(ctx("x", { content: '---\npermalink: "old%20page"\n---\nbody', title: "T", nano_id: "N1abcde" }, noDb));
    expect(res.status).toBe(200);
  });

  it("accepts nested, accented and spaced-free permalinks", async () => {
    noteApi.load.mockResolvedValue(null);
    for (const ok of ["notes/été", "a-b_c", "2026/12/09/jour"]) {
      const res = await PUT(ctx("x", { content: `---\npermalink: "${ok}"\n---\nbody`, title: "T" }, noDb));
      expect(res.status, ok).toBe(201);
    }
  });
});

describe("PUT /api/publish/:slug — a deleted note written again", () => {
  it("asks for the author's deleted note at that short id and address to be brought back, then updates it", async () => {
    tomb.restoreDeleted.mockResolvedValueOnce("N1");
    noteApi.load.mockResolvedValue({ raw: { nano_id: "N1", owner_id: "u1", slug: "same" } });
    const res = await PUT(ctx("same", { content: "---\npermalink: same\n---\nmine", title: "T", nano_id: "N1abcde" }, noDb));
    expect(res.status).toBe(200);
    expect(tomb.restoreDeleted).toHaveBeenCalledWith(expect.anything(), "u1", { nanoId: "N1abcde", slug: "same" });
    expect(noteApi.update).toHaveBeenCalledOnce();
  });
});

describe("PUT /api/publish/:slug — stale writes", () => {
  const sha = async (t: string) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  // The stored content, whichever query asks for it.
  const storedDb = (content: string) => ({
    prepare: () => ({ bind: () => ({ first: async () => ({ content }) }) }),
  });
  const body = (extra: any = {}) => ({
    content: "---\npermalink: same\n---\nmine",
    title: "T",
    nano_id: "N1abcde",
    ...extra,
  });
  beforeEach(() => {
    noteApi.load.mockResolvedValue({ raw: { nano_id: "N1", owner_id: "u1", slug: "same" } });
  });

  it("answers 409 stale and does not overwrite when the note changed online since the client's last sync", async () => {
    const res = await PUT(ctx("same", body({ base_hash: await sha("what I last saw") }), storedDb("edited online since")));
    expect(res.status).toBe(409);
    const out = await res.json();
    expect(out.code).toBe("stale");
    expect(out.current_hash).toBe(await sha("edited online since"));
    expect(noteApi.update).not.toHaveBeenCalled();
  });

  it("updates when the base is still what is stored, and returns the new hash", async () => {
    const res = await PUT(ctx("same", body({ base_hash: await sha("unchanged") }), storedDb("unchanged")));
    expect(res.status).toBe(200);
    expect(noteApi.update).toHaveBeenCalledOnce();
    expect(typeof (await res.json()).hash).toBe("string");
  });

  it("overwrites anyway when the client forces it", async () => {
    const res = await PUT(ctx("same", body({ base_hash: await sha("old"), force: true }), storedDb("edited online")));
    expect(res.status).toBe(200);
    expect(noteApi.update).toHaveBeenCalledOnce();
  });

  it("does not judge a client that sends no base (older plugin, first publish)", async () => {
    const res = await PUT(ctx("same", body(), storedDb("anything")));
    expect(res.status).toBe(200);
    expect(noteApi.update).toHaveBeenCalledOnce();
  });
});
