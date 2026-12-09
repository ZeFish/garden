import { describe, it, expect, vi } from "vitest";

// The index tells each client where a note lives. The address comes from the
// account (a verified custom domain changes it), so clients write the
// server-owned front matter keys it returns instead of guessing.

const user = vi.hoisted(() => ({ id: "u1", username: "francis" }));
const personal = vi.hoisted(() => ({ value: false }));

vi.mock("@stnd/server/cors", () => ({ getCorsHeaders: () => ({}) }));
vi.mock("@modules/core/models/Author", () => {
  class Author {
    static resolveApiKey = async () => user;
    static getNoteUrl = (_u: any, slug: string, o: any = {}) =>
      o.isPersonal ? `https://francisfontaine.com/${slug}` : `https://standard.garden/@francis/${slug}`;
    static isNotePersonalToOwnDomain = () => personal.value;
  }
  return { default: Author };
});

import { GET } from "../index";

const db = {
  prepare: () => ({
    bind: () => ({
      all: async () => ({ results: [{ slug: "a", title: "A", content: "x", updated_at: "", created_at: "", nano_id: "n1" }] }),
    }),
  }),
};
const call = () =>
  GET({ request: new Request("http://x/api/publish", { headers: { "x-api-key": "k" } }), locals: { root: { db } } } as any);

describe("GET /api/publish", () => {
  it("gives each note its public address on standard.garden by default", async () => {
    personal.value = false;
    const { notes } = await (await call()).json();
    expect(notes[0].frontmatter).toEqual({ "garden-url": "https://standard.garden/@francis/a", "garden-short": "https://stnd.gd/n1" });
  });
  it("follows a verified custom domain", async () => {
    personal.value = true;
    const { notes } = await (await call()).json();
    expect(notes[0].frontmatter).toEqual({ "garden-url": "https://francisfontaine.com/a", "garden-short": "https://stnd.gd/n1" });
  });
});
