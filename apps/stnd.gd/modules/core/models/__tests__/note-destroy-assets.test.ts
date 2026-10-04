import { describe, it, expect, vi, afterEach } from "vitest";
import { Note } from "../Note";
import { createMockGarden } from "../database.js";
import { analyzeAssets, referencedFileNames, referencedKeys } from "../assetAudit";

const OWNER = "test-system-user";
const KEY = `${OWNER}/attachments/${"a".repeat(64)}.png`; // far longer than D1's 50-byte LIKE limit
const SHARED = `${OWNER}/attachments/${"b".repeat(64)}.jpg`;

function setup(opts: { content: string; referenced?: string[] }) {
  const deleted: string[] = [];
  const marked: string[] = [];
  const queries: string[] = [];
  const db: any = {
    prepare: (sql: string) => ({
      bind: (...args: any[]) => {
        queries.push(sql);
        return {
          run: async () => {
            if (/UPDATE assets SET orphaned_at/.test(sql)) marked.push(args[1]);
            return {};
          },
          all: async () => ({ results: /FROM note_assets WHERE nano_id/.test(sql) ? (opts.referenced || []).map((asset_key) => ({ asset_key })) : [] }),
          first: async () => null,
        };
      },
    }),
    batch: async () => [],
  };
  const waiting: Promise<unknown>[] = [];
  const root: any = {
    ...createMockGarden(),
    db,
    bucket: { delete: async (k: string) => void deleted.push(k) },
    waitUntil: (p: Promise<unknown>) => void waiting.push(p),
    user: { raw: { id: OWNER, isAuthenticated: true, role: "admin" } },
  };
  const note = new Note(root, { nano_id: "n1", slug: "s", owner_id: OWNER, title: "T", content: opts.content, frontmatter: {} } as any);
  vi.spyOn(Note, "load").mockResolvedValue(note);
  return { root, deleted, marked, queries, settle: () => Promise.all(waiting) };
}

afterEach(() => vi.restoreAllMocks());

describe("deleting a note releases its files; the sweep, not the request, removes them", () => {
  it("deletes nothing from the bucket, and marks the files this note referenced", async () => {
    const t = setup({ content: `![](https://standard.garden/cdn/${KEY})`, referenced: [KEY, SHARED] });
    await Note.destroy(t.root, "n1");
    await t.settle();
    expect(t.deleted).toEqual([]);
    expect(t.marked.sort()).toEqual([KEY, SHARED].sort());
  });

  it("never queries a note's text with LIKE (D1 refuses patterns over 50 bytes)", async () => {
    const t = setup({ content: `![](/cdn/${KEY})`, referenced: [KEY] });
    await Note.destroy(t.root, "n1");
    await t.settle();
    expect(t.queries.some((q) => /\bLIKE\b/i.test(q) && /content/.test(q))).toBe(false);
  });

  it("marks only files nothing else refers to (the UPDATE itself checks the other notes)", async () => {
    const t = setup({ content: "x", referenced: [KEY] });
    await Note.destroy(t.root, "n1");
    await t.settle();
    const guard = t.queries.find((q) => /UPDATE assets SET orphaned_at/.test(q))!;
    expect(guard).toMatch(/NOT EXISTS \(SELECT 1 FROM note_assets WHERE asset_key = \?\)/);
  });
});

describe("the ghost-file report", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 9, 10);
  const obj = (key: string, size: number, age: number) => ({ key, size, uploaded: now - age });

  it("reads file names out of text and frontmatter", () => {
    const names = referencedFileNames([`![](https://standard.garden/cdn/u/attachments/x1.png) and (/cdn/u/attachments/x2.jpg)`, '{"cover":"/cdn/u/attachments/x3.webp"}', null]);
    expect([...names].sort()).toEqual(["x1.png", "x2.jpg", "x3.webp"]);
  });

  it("judges the other storage layouts by their full key, and by percent-decoded names", () => {
    const keys = referencedKeys(["![](/cdn/u/obsidian/my-note/photo%20one.jpg)", "[x](https://standard.garden/cdn/u/obsidian/other/b.png)"]);
    expect(keys.has("u/obsidian/my-note/photo one.jpg")).toBe(true);
    const report = analyzeAssets({
      now,
      referenced: new Set(),
      referencedKeys: keys,
      noteIds: new Set(),
      objects: [
        obj("u/obsidian/my-note/photo one.jpg", 10, 30 * day),
        obj("u/obsidian/other/b.png", 20, 30 * day),
        obj("u/obsidian/gone/c.png", 400, 30 * day),
        obj("u/obsidian/new/d.png", 5, 1000),
      ],
    });
    expect(report.other.unreferenced).toEqual({ count: 1, bytes: 400 });
    expect(report.other.unreferencedPrefixes[0].prefix).toBe("u/obsidian/");
    expect(report.unreferencedSample.map((o) => o.key)).toEqual(["u/obsidian/gone/c.png"]);
  });

  it("counts what is in use, what is too young to judge, and what nothing points to", () => {
    const report = analyzeAssets({
      now,
      referenced: new Set(["used.png"]),
      noteIds: new Set(["live"]),
      objects: [
        obj("u/attachments/used.png", 100, 30 * day),
        obj("u/attachments/ghost.png", 400, 30 * day),
        obj("u/attachments/fresh.png", 50, 2 * 60 * 60 * 1000),
        obj("live.md", 10, day),
        obj("dead.md", 20, day),
        obj("system/log.json", 5, day),
      ],
    });
    expect(report.uploads.inUse).toEqual({ count: 1, bytes: 100 });
    expect(report.uploads.orphans).toEqual({ count: 1, bytes: 400 });
    expect(report.uploads.tooYoungToJudge).toEqual({ count: 1, bytes: 50 });
    expect(report.noteCopies.withoutNote).toEqual({ count: 1, bytes: 20 });
    expect(report.other.total.count).toBe(1);
    expect(report.other.unreferenced.count).toBe(0); // system files are never ghosts
    expect(report.orphanSample.map((o) => o.key)).toEqual(["u/attachments/ghost.png"]);
    expect(report.bucket.count).toBe(6);
  });
});
