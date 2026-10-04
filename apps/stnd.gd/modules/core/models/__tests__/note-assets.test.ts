import { describe, it, expect, vi } from "vitest";
import { extractAssetKeys, diffKeys, syncNoteAssets, releaseNoteAssets, recordAsset } from "../noteAssets";

const A = "u1/attachments/" + "a".repeat(64) + ".jpg";
const B = "u1/attachments/" + "b".repeat(64) + ".png";

/** A database that remembers what was asked and answers note_assets from a given set. */
function fakeDb(existing: string[] = []) {
  const log: { sql: string; args: any[] }[] = [];
  const db: any = {
    prepare: (sql: string) => ({
      bind: (...args: any[]) => {
        const st = { sql, args, kind: "stmt" };
        return {
          ...st,
          run: async () => (log.push({ sql, args }), {}),
          all: async () => (log.push({ sql, args }), { results: /SELECT asset_key FROM note_assets/.test(sql) ? existing.map((asset_key) => ({ asset_key })) : [] }),
        };
      },
    }),
    batch: async (stmts: any[]) => void stmts.forEach((s) => log.push({ sql: s.sql, args: s.args })),
  };
  return { db, log };
}

describe("which files a note names", () => {
  it("reads every layout, signed or not, encoded or not", () => {
    const keys = extractAssetKeys(
      `![](https://standard.garden/cdn/${A})\n![](/cdn/_s/1700000000.abc_DEF-1/${B})\n![](/cdn/u1/obsidian/my-note/photo%20one.jpg)\ncover: /cdn/system/backups/x.json`,
    );
    expect([...keys].sort()).toEqual([A, B, "u1/obsidian/my-note/photo one.jpg"].sort());
  });
  it("ignores text that is not a file", () => {
    expect(extractAssetKeys("no files here, only /cdn/ and https://x.test/cdn/").size).toBe(0);
    expect(extractAssetKeys(null).size).toBe(0);
  });
  it("diffs the keys a note had and has", () => {
    expect(diffKeys([A, B], [B, "c"])).toEqual({ added: ["c"], removed: [A], keep: [B] });
  });
});

describe("keeping the references right", () => {
  it("adds new files, drops removed ones, and marks a removed file orphaned only if no other note has it", async () => {
    const { db, log } = fakeDb([A]);
    const r = await syncNoteAssets(db, "n1", `![](/cdn/${B})`);
    expect(r).toEqual({ added: 1, removed: 1 });
    const sqls = log.map((l) => l.sql).join("\n");
    expect(sqls).toMatch(/INSERT OR IGNORE INTO note_assets/);
    expect(sqls).toMatch(/DELETE FROM note_assets WHERE nano_id = \? AND asset_key = \?/);
    expect(sqls).toMatch(/UPDATE assets SET orphaned_at = NULL WHERE key = \?/); // the new file is in use again
    const mark = log.find((l) => /orphaned_at = COALESCE/.test(l.sql))!;
    expect(mark.sql).toMatch(/NOT EXISTS \(SELECT 1 FROM note_assets WHERE asset_key = \?\)/);
    expect(mark.args[1]).toBe(A);
  });

  it("does nothing when nothing changed", async () => {
    const { db, log } = fakeDb([A]);
    expect(await syncNoteAssets(db, "n1", `![](/cdn/${A})`)).toEqual({ added: 0, removed: 0 });
    expect(log.filter((l) => /INSERT|DELETE|UPDATE/.test(l.sql))).toHaveLength(0);
  });

  it("never throws: a ledger hiccup must not fail a publish", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db: any = { prepare: () => { throw new Error("D1 down"); } };
    expect(await syncNoteAssets(db, "n1", "x")).toBeNull();
    await expect(releaseNoteAssets(db, "n1")).resolves.toBeUndefined();
    await expect(recordAsset(db, { key: A, ownerId: "u1", size: 1 })).resolves.toBeUndefined();
  });

  it("records an upload with its size, refreshing the size on a second upload", async () => {
    const { db, log } = fakeDb();
    await recordAsset(db, { key: A, ownerId: "u1", size: 1234, contentType: "image/jpeg" });
    expect(log[0].sql).toMatch(/ON CONFLICT\(key\) DO UPDATE SET size = excluded\.size/);
    expect(log[0].args).toEqual([A, "u1", 1234, "image/jpeg"]);
  });
});
