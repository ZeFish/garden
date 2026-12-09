import { describe, it, expect } from "vitest";
import { Note } from "../Note";

// A composted note is a removed note. The moderator's "compost" and the author's
// own deletion both set `composted = 1`; listings already skip those rows, but
// the lookup behind a note's own address did not — so a removed note kept
// serving, to anyone with its link or a search engine's memory of it.

const rootFor = (row: any, viewer: any = { isAuthenticated: false, id: undefined, role: "user" }) =>
  ({
    db: { prepare: () => ({ bind: () => ({ first: async () => row }) }) },
    bucket: null,
    garden: null,
    user: { raw: viewer, canView: () => ({ allowed: true }) },
  }) as any;

const row = (extra: any = {}) => ({
  nano_id: "abc123",
  slug: "a-note",
  owner_id: "owner-1",
  username: "someone",
  visibility: "public",
  content: "hello",
  composted: 0,
  frontmatter: "{}",
  ...extra,
});

const load = (root: any) => Note.load(root, "@someone/a-note", { applyThemeDefaults: false });

describe("Note.load: a composted note is gone", () => {
  it("serves a live note", async () => {
    expect(await load(rootFor(row()))).not.toBeNull();
  });

  it("does not serve a composted note to a visitor", async () => {
    expect(await load(rootFor(row({ composted: 1 })))).toBeNull();
  });

  it("does not serve it to another signed-in author", async () => {
    const other = { isAuthenticated: true, id: "owner-2", role: "user" };
    expect(await load(rootFor(row({ composted: 1 }), other))).toBeNull();
  });

  it("still gives it to its owner and to a moderator, who manage the compost", async () => {
    const owner = { isAuthenticated: true, id: "owner-1", role: "user" };
    const mod = { isAuthenticated: true, id: "m", role: "moderator" };
    expect(await load(rootFor(row({ composted: 1 }), owner))).not.toBeNull();
    expect(await load(rootFor(row({ composted: 1 }), mod))).not.toBeNull();
  });
});
