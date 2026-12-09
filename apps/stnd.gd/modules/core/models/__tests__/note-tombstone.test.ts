import { describe, it, expect, beforeEach } from "vitest";
import { makeDb } from "../../../../workers/compost/__tests__/helpers/fakes";
import { softDelete, restoreDeleted, listDeleted } from "../noteTombstone";

// A deleted note is kept for a while and comes back when written again.

let t: ReturnType<typeof makeDb>;
const ME = "test-system-user";

function addNote(id: string, slug: string, extra: Record<string, any> = {}) {
  t.sqlite
    .prepare("INSERT INTO notes (nano_id, slug, owner_id, title, content, visibility) VALUES (?, ?, ?, 'T', 'body', 'public')")
    .run(id, slug, extra.owner || ME);
  if (extra.composted) t.sqlite.prepare("UPDATE notes SET composted = 1, composted_at = ? WHERE nano_id = ?").run(extra.at ?? null, id);
}
const row = (id: string) => t.sqlite.prepare("SELECT composted, composted_at, content FROM notes WHERE nano_id = ?").get(id) as any;

beforeEach(() => {
  t = makeDb();
  for (const id of [ME, "someone-else"]) {
    t.sqlite
      .prepare(`INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, username) VALUES (?, ?, ?, 1, ?, ?, ?)`)
      .run(id, id, `${id}@x.test`, "2026-01-01", "2026-01-01", id);
  }
});

describe("soft delete", () => {
  it("hides the note, dates the deletion and keeps the text", async () => {
    addNote("n1", "a");
    expect(await softDelete(t.db, ME, "n1")).toBe(true);
    const r = row("n1");
    expect(r.composted).toBe(1);
    expect(r.composted_at).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(r.content).toBe("body");
  });
  it("is the author's only: another account cannot delete it", async () => {
    addNote("n1", "a");
    expect(await softDelete(t.db, "someone-else", "n1")).toBe(false);
    expect(row("n1").composted).toBe(0);
  });
  it("lists what was deleted, for a client to know", async () => {
    addNote("n1", "a");
    addNote("n2", "b");
    await softDelete(t.db, ME, "n1");
    const list = await listDeleted(t.db, ME);
    expect(list.map((d) => [d.slug, d.nano_id])).toEqual([["a", "n1"]]);
    expect(list[0].deleted_at).toBeTruthy();
  });
});

describe("restore", () => {
  it("brings a deleted note back by its short id", async () => {
    addNote("n1", "a");
    await softDelete(t.db, ME, "n1");
    expect(await restoreDeleted(t.db, ME, { nanoId: "n1", slug: "other" })).toBe("n1");
    expect(row("n1")).toMatchObject({ composted: 0, composted_at: null });
  });
  it("brings it back by its address when no short id is given", async () => {
    addNote("n1", "a");
    await softDelete(t.db, ME, "n1");
    expect(await restoreDeleted(t.db, ME, { slug: "a" })).toBe("n1");
  });
  it("does not take an address a live note holds", async () => {
    addNote("n1", "a");
    await softDelete(t.db, ME, "n1");
    addNote("n2", "a");
    expect(await restoreDeleted(t.db, ME, { slug: "a" })).toBeNull();
    expect(row("n1").composted).toBe(1);
  });
  it("never brings back a moderator's removal (no deletion date) or another author's note", async () => {
    addNote("n1", "a", { composted: true, at: null });
    addNote("n2", "b", { composted: true, at: "2026-12-01T00:00:00.000Z", owner: "someone-else" });
    expect(await restoreDeleted(t.db, ME, { nanoId: "n1", slug: "a" })).toBeNull();
    expect(await restoreDeleted(t.db, ME, { nanoId: "n2", slug: "b" })).toBeNull();
    expect(row("n1").composted).toBe(1);
  });
});
