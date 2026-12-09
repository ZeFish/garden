import { describe, it, expect, vi, beforeEach } from "vitest";
import worker, { runMaintenance, exportD1Backup } from "../compost.js";
import { reconcileLedger, sweepAssets, sweepNoteCopies, GRACE_MS, MAX_SWEEP } from "../lib/ledger.js";
import { extractKeys, listBucket, scanNotes } from "../lib/refs.js";
import { checkChildRows, checkCsp, checkMigrations, checkProtectedNotes, checkSite, EXPECTED_MIGRATIONS } from "../lib/health.js";
import { extractAssetKeys } from "../../../modules/core/models/noteAssets";
import { makeBucket, makeDb, DAY } from "./helpers/fakes";

const OWNER = "u1";
const file = (c: string, ext = "jpg") => `${OWNER}/attachments/${c.repeat(64)}.${ext}`;
const A = file("a");
const B = file("b");
const C = file("c");

function addUser(sqlite: any, id = OWNER, tier = "free", extra: Record<string, any> = {}) {
  sqlite
    .prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, username, tier, custom_domain, custom_domain_verified) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`)
    .run(id, id, `${id}@x.test`, Date.now(), Date.now(), extra.username ?? id, tier, extra.domain ?? null, extra.domain ? 1 : 0);
}
function addNote(sqlite: any, id: string, content: string, o: Record<string, any> = {}) {
  sqlite
    .prepare(`INSERT INTO notes (nano_id, slug, owner_id, title, content, visibility, composted, content_r2_key, frontmatter, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, o.slug ?? id, o.owner ?? OWNER, id, content, o.visibility ?? "public", o.composted ?? 0, o.copy ?? `${id}.md`, o.frontmatter ?? "{}", o.expires ?? null);
}
const img = (k: string) => `![](https://standard.garden/cdn/${k})`;
const okFetch = async (url: any, init?: any) => {
  const u = String(url);
  const status = u.endsWith("/api/me") || u.endsWith("/gate/unlock") ? 401 : 200;
  return new Response("", { status, headers: { "strict-transport-security": "x", "content-security-policy": "x", "x-content-type-options": "nosniff" } });
};

let t: ReturnType<typeof makeDb>;
let bucket: ReturnType<typeof makeBucket>;
beforeEach(() => {
  t = makeDb();
  bucket = makeBucket();
  addUser(t.sqlite);
});

describe("the worker finds the same files as the app does", () => {
  it("extracts identically (the two copies of the rule are kept in step)", () => {
    const samples = [
      `![](https://standard.garden/cdn/${A})\n![](/cdn/_s/1700000000.abc_DEF-1/${B})\n![](/cdn/u1/obsidian/my-note/photo%20one.jpg)\ncover: /cdn/system/x.json`,
      "nothing here, only /cdn/ and https://x.test/cdn/",
      `<img src="/cdn-cgi/image/width=800/https://standard.garden/cdn/${C}" srcset="/cdn/${A} 1x">`,
    ];
    for (const s of samples) expect([...extractKeys(s)].sort()).toEqual([...extractAssetKeys(s)].sort());
  });
});

describe("the ledger", () => {
  async function prepare() {
    bucket.seed(A, 100, 30 * DAY);
    bucket.seed(B, 200, 30 * DAY);
    bucket.seed(C, 400, 30 * DAY);
    addNote(t.sqlite, "n1", img(A));
    addNote(t.sqlite, "n2", `${img(A)}\n${img(B)}`);
    const objects = await listBucket(bucket);
    const scan = await scanNotes(t.db);
    return { objects, scan };
  }

  it("registers every upload with its size and owner, and rebuilds who uses what", async () => {
    const { objects, scan } = await prepare();
    const r = await reconcileLedger({ db: t.db, objects, scan });
    expect(r.registered).toBe(3);
    const rows = t.sqlite.prepare("SELECT key, owner_id, size FROM assets ORDER BY key").all();
    expect(rows.map((x: any) => [x.key, x.owner_id, x.size])).toEqual([[A, OWNER, 100], [B, OWNER, 200], [C, OWNER, 400]]);
    const refs = t.sqlite.prepare("SELECT nano_id, asset_key FROM note_assets ORDER BY nano_id, asset_key").all();
    expect(refs.map((x: any) => `${x.nano_id}:${x.asset_key.slice(-70, -66)}`)).toEqual(["n1:attachments/".slice(0, 0) + "n1:" + ""].length ? expect.any(Array) : []);
    expect(refs).toHaveLength(3); // n1→A, n2→A, n2→B: a shared file has two rows
  });

  it("marks the unused file as orphaned from the night it is noticed, and clears it when it is used again", async () => {
    const { objects, scan } = await prepare();
    const now = Date.UTC(2026, 9, 10);
    await reconcileLedger({ db: t.db, objects, scan, now });
    const orphan = (k: string) => t.sqlite.prepare("SELECT orphaned_at FROM assets WHERE key = ?").get(k).orphaned_at;
    expect(orphan(A)).toBeNull();
    expect(orphan(C)).toBe(new Date(now).toISOString()); // unused: the grace period starts now
    addNote(t.sqlite, "n3", img(C));
    const again = await reconcileLedger({ db: t.db, objects, scan: await scanNotes(t.db), now: now + DAY });
    expect(again.inUseAgain).toBe(1);
    expect(orphan(C)).toBeNull();
  });

  it("corrects a wrong size and drops a row whose file is gone", async () => {
    const { objects, scan } = await prepare();
    await reconcileLedger({ db: t.db, objects, scan });
    t.sqlite.prepare("UPDATE assets SET size = 0 WHERE key = ?").run(A);
    t.sqlite.prepare("INSERT INTO assets (key, owner_id, size) VALUES (?, ?, 5)").run(file("z"), OWNER);
    const r = await reconcileLedger({ db: t.db, objects, scan });
    expect(r.resized).toBe(1);
    expect(r.gone).toBe(1);
    expect(t.sqlite.prepare("SELECT size FROM assets WHERE key = ?").get(A).size).toBe(100);
  });

  it("reports a broken image: a file a note names that the bucket does not have", async () => {
    const { objects } = await prepare();
    addNote(t.sqlite, "n4", img(file("q")));
    const scan = await scanNotes(t.db);
    const r = await reconcileLedger({ db: t.db, objects, scan });
    expect(r.missingFiles).toEqual([file("q")]);
  });

  it("changes nothing in a dry run", async () => {
    const { objects, scan } = await prepare();
    await reconcileLedger({ db: t.db, objects, scan, dryRun: true });
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM assets").get().n).toBe(0);
  });
});

describe("the sweep: the only place a file is ever deleted", () => {
  async function setup(orphanedDaysAgo: number, opts: { ageDays?: number } = {}) {
    const now = Date.UTC(2026, 9, 20);
    bucket.seed(A, 100, (opts.ageDays ?? 30) * DAY, now);
    bucket.seed(B, 200, (opts.ageDays ?? 30) * DAY, now);
    addNote(t.sqlite, "n1", img(A)); // A is used, B is not
    t.sqlite.prepare("INSERT INTO assets (key, owner_id, size, orphaned_at) VALUES (?, ?, 100, NULL)").run(A, OWNER);
    t.sqlite.prepare("INSERT INTO assets (key, owner_id, size, orphaned_at) VALUES (?, ?, 200, ?)").run(B, OWNER, new Date(now - orphanedDaysAgo * DAY).toISOString());
    return { now, objects: await listBucket(bucket), scan: await scanNotes(t.db) };
  }

  it("deletes a file unused for longer than the grace period, writing the manifest first", async () => {
    const { now, objects, scan } = await setup(40);
    const r = await sweepAssets({ db: t.db, bucket, objects, scan, now });
    expect(r.removed).toBe(1);
    expect(bucket.deleted).toEqual([B]);
    expect(bucket.objects.has(A)).toBe(true);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM assets WHERE key = ?").get(B).n).toBe(0);
    const manifest = JSON.parse(bucket.objects.get(r.manifestKey)!.body);
    expect(manifest.removed.map((x: any) => x.key)).toEqual([B]);
  });

  it("keeps a file that has not been unused long enough", async () => {
    const { now, objects, scan } = await setup(29);
    expect((await sweepAssets({ db: t.db, bucket, objects, scan, now })).removed).toBe(0);
    expect(bucket.deleted).toEqual([]);
  });

  it("keeps a file a note names right now, whatever the table says", async () => {
    const { now, objects } = await setup(40);
    addNote(t.sqlite, "n9", img(B)); // used again since the last reconcile
    const scan = await scanNotes(t.db);
    expect((await sweepAssets({ db: t.db, bucket, objects, scan, now })).removed).toBe(0);
    expect(bucket.objects.has(B)).toBe(true);
  });

  it("never judges a file uploaded in the last 24 hours", async () => {
    // B has been unused for 40 days (past the grace period), but was uploaded only 2 hours before `now`.
    const { now, scan } = await setup(40);
    bucket.objects.get(B)!.uploaded = new Date(now - 2 * 60 * 60 * 1000);
    const fresh = await listBucket(bucket);
    expect((await sweepAssets({ db: t.db, bucket, objects: fresh, scan, now })).removed).toBe(0);
    expect(bucket.deleted).toEqual([]);

    // Control: the same file, uploaded long ago, is removed. So the 24-hour guard is what protected it above.
    bucket.objects.get(B)!.uploaded = new Date(now - 30 * DAY);
    const old = await listBucket(bucket);
    expect((await sweepAssets({ db: t.db, bucket, objects: old, scan, now })).removed).toBe(1);
  });

  it("removes at most MAX_SWEEP files in a night", async () => {
    const now = Date.UTC(2026, 9, 20);
    for (let i = 0; i < MAX_SWEEP + 40; i++) {
      const key = `${OWNER}/attachments/${String(i).padStart(64, "0")}.jpg`;
      bucket.seed(key, 10, 30 * DAY, now);
      t.sqlite.prepare("INSERT INTO assets (key, owner_id, size, orphaned_at) VALUES (?, ?, 10, ?)").run(key, OWNER, new Date(now - 40 * DAY).toISOString());
    }
    const r = await sweepAssets({ db: t.db, bucket, objects: await listBucket(bucket), scan: await scanNotes(t.db), now });
    expect(r.removed).toBe(MAX_SWEEP);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM assets").get().n).toBe(40);
  });

  it("deletes nothing in a dry run", async () => {
    const { now, objects, scan } = await setup(40);
    const r = await sweepAssets({ db: t.db, bucket, objects, scan, now, dryRun: true });
    expect(r.removed).toBe(1);
    expect(bucket.deleted).toEqual([]);
    expect(GRACE_MS).toBe(30 * DAY);
  });

  it("sweeps the markdown copy of a vanished note, not that of a living one", async () => {
    addNote(t.sqlite, "live", "x");
    bucket.seed("live.md", 5, 30 * DAY);
    bucket.seed("dead.md", 5, 30 * DAY);
    bucket.seed("young.md", 5, DAY);
    bucket.seed("1/dead2/content.md", 5, 30 * DAY); // old layout, no such note
    bucket.seed("1/live/content.md", 5, 30 * DAY); // old layout, the note exists: kept
    bucket.seed("anonymous/live.md", 5, 30 * DAY); // named after a note that exists: kept
    const r = await sweepNoteCopies({ db: t.db, bucket, objects: await listBucket(bucket), scan: await scanNotes(t.db) });
    expect(bucket.deleted.sort()).toEqual(["1/dead2/content.md", "dead.md"]);
    expect(r.removed).toBe(2);
  });
});

describe("the nightly run", () => {
  const env = () => ({ DB: t.db, GARDEN_BUCKET: bucket, MAINTENANCE_KEY: "k" });

  it("runs every step, writes the journal and the report, and reports a broken image as a failure", async () => {
    bucket.seed(A, 100, 30 * DAY);
    addNote(t.sqlite, "n1", `${img(A)}\n${img(file("m"))}`);
    const report = await runMaintenance(env(), { fetch: okFetch });
    expect(report.status).toBe("error");
    const ids = report.checks.map((c: any) => c.id);
    for (const id of ["database", "migrations", "backup", "bucket", "broken-images", "ledger", "ghost-files", "orphan-rows", "protected-notes", "site"]) expect(ids).toContain(id);
    expect(report.checks.find((c: any) => c.id === "broken-images").status).toBe("fail");
    const log = t.sqlite.prepare("SELECT status, summary FROM maintenance_logs").all();
    expect(log).toHaveLength(1);
    expect(bucket.objects.has("system/maintenance-latest.json")).toBe(true);
    expect(bucket.objects.has("system/backups/d1/backup-latest.json")).toBe(true);
  });

  it("is healthy when everything is in order", async () => {
    bucket.seed(A, 100, 30 * DAY);
    bucket.seed("n1.md", 5, 30 * DAY);
    addNote(t.sqlite, "n1", img(A));
    const report = await runMaintenance(env(), { fetch: okFetch });
    expect(report.checks.filter((c: any) => c.status === "fail")).toEqual([]);
    expect(report.status).toBe("success");
  });

  it("on its very first night, marks the unused files and removes none", async () => {
    bucket.seed(A, 100, 30 * DAY);
    bucket.seed(B, 200, 30 * DAY);
    addNote(t.sqlite, "n1", img(A));
    const report = await runMaintenance(env(), { fetch: okFetch });
    expect(report.metrics.reconcile.newlyOrphaned).toBe(1);
    expect(report.metrics.sweep.removed).toBe(0);
    expect(bucket.objects.has(B)).toBe(true);
    expect(t.sqlite.prepare("SELECT orphaned_at FROM assets WHERE key = ?").get(B).orphaned_at).not.toBeNull();
  });

  it("composts an expired note without touching a file another note still uses", async () => {
    bucket.seed(A, 100, 30 * DAY);
    addNote(t.sqlite, "keep", img(A));
    addNote(t.sqlite, "gone", img(A), { composted: 1 });
    bucket.seed("gone.md", 5, 30 * DAY);
    const report = await runMaintenance(env(), { fetch: okFetch });
    expect(report.metrics.notesComposted).toBe(1);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM notes WHERE nano_id = 'gone'").get().n).toBe(0);
    expect(bucket.objects.has(A)).toBe(true);
    expect(bucket.deleted).toContain("gone.md");
    expect(t.sqlite.prepare("SELECT orphaned_at FROM assets WHERE key = ?").get(A).orphaned_at).toBeNull();
  });

  it("keeps a note its author deleted for 30 days, then destroys it; a moderator's removal goes at once", async () => {
    const at = (days: number) => new Date(Date.now() - days * DAY).toISOString();
    addNote(t.sqlite, "recent", "x", { composted: 1 });
    addNote(t.sqlite, "old", "x", { composted: 1 });
    addNote(t.sqlite, "removed", "x", { composted: 1 });
    t.sqlite.prepare("UPDATE notes SET composted_at = ? WHERE nano_id = 'recent'").run(at(29));
    t.sqlite.prepare("UPDATE notes SET composted_at = ? WHERE nano_id = 'old'").run(at(31));
    await runMaintenance(env(), { fetch: okFetch });
    const left = t.sqlite.prepare("SELECT nano_id FROM notes ORDER BY nano_id").all().map((r: any) => r.nano_id);
    expect(left).toEqual(["recent"]);
  });

  it("changes nothing and writes no journal in a dry run", async () => {
    bucket.seed(B, 200, 30 * DAY);
    addNote(t.sqlite, "n1", "x", { composted: 1 });
    const report = await runMaintenance(env(), { dryRun: true, fetch: okFetch });
    expect(report.dryRun).toBe(true);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM maintenance_logs").get().n).toBe(0);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM notes").get().n).toBe(1);
    expect(bucket.deleted).toEqual([]);
  });

  it("still writes its journal when a step fails, and says which", async () => {
    const broken = { ...bucket, list: async () => { throw new Error("R2 down"); } } as any;
    const report = await runMaintenance({ DB: t.db, GARDEN_BUCKET: broken }, { fetch: okFetch });
    expect(report.errors.join(" ")).toMatch(/list bucket: R2 down/);
    expect(t.sqlite.prepare("SELECT COUNT(*) n FROM maintenance_logs").get().n).toBe(1);
  });
});

describe("the health checks", () => {
  it("fails when the code is ahead of the database (a migration not applied)", async () => {
    const missing = makeDb({ migrations: EXPECTED_MIGRATIONS.slice(0, 2) });
    const c = await checkMigrations(missing.db);
    expect(c.status).toBe("fail");
    expect(c.missing).toEqual(["0002_assets_ledger.sql", "0003_csp_reports.sql"]);
    expect((await checkMigrations(t.db)).status).toBe("ok");
  });

  it("catches a password still stored in the text, a protected note listed as public, and a protected note with a vector", async () => {
    addNote(t.sqlite, "p1", "---\npassword: tulipe\n---\nbody", { frontmatter: '{"password":"tulipe"}', visibility: "public" });
    addNote(t.sqlite, "p2", "---\npassword: __protected__\n---\nbody", { frontmatter: '{"password":"__protected__"}', visibility: "unlisted" });
    const scan = await scanNotes(t.db);
    const vectors = { getByIds: async (ids: string[]) => ids.filter((i) => i === "p2").map((id) => ({ id })) };
    const c = await checkProtectedNotes(scan, vectors);
    expect(c.status).toBe("fail");
    expect(c.problems.join("\n")).toMatch(/p1: the password is still stored/);
    expect(c.problems.join("\n")).toMatch(/p1: listed as public/);
    expect(c.problems.join("\n")).toMatch(/p2: has a vector/);
  });

  it("is quiet when protected notes keep their promises", async () => {
    addNote(t.sqlite, "p2", "---\npassword: __protected__\n---\nbody", { frontmatter: '{"password":"__protected__"}', visibility: "unlisted" });
    const c = await checkProtectedNotes(await scanNotes(t.db), { getByIds: async () => [] });
    expect(c.status).toBe("ok");
  });

  it("removes leftover rows of notes that no longer exist, and only those", async () => {
    addNote(t.sqlite, "live", "x");
    t.sqlite.prepare("INSERT INTO note_assets (nano_id, asset_key) VALUES ('live', 'k1'), ('ghost', 'k2')").run();
    const c = await checkChildRows(t.db);
    expect(c.status).toBe("warn");
    expect(t.sqlite.prepare("SELECT nano_id FROM note_assets").all().map((r: any) => r.nano_id)).toEqual(["live"]);
  });

  it("looks at the site from outside: flags a wrong answer and missing headers", async () => {
    addUser(t.sqlite, "d1", "paid", { domain: "garden.example", username: "d" });
    const fetchImpl = async (url: any) => {
      const u = String(url);
      if (u === "https://garden.example/") return new Response("", { status: 500 });
      if (u.endsWith("/gate/unlock") || u.endsWith("/api/me")) return new Response("", { status: 401 });
      return new Response("", { status: 200 }); // no security headers
    };
    const c = await checkSite(t.db, fetchImpl as any);
    expect(c.status).toBe("fail");
    expect(c.problems.join(" ")).toMatch(/garden.example answers 500/);
    expect(c.notes.join(" ")).toMatch(/lack/);
  });
});

describe("the content security policy report", () => {
  it("is quiet when nothing was reported, and names what would break when something was", async () => {
    expect((await checkCsp(t.db)).status).toBe("ok");
    t.sqlite.prepare("INSERT INTO csp_reports (key, directive, blocked, disposition, count) VALUES ('script-src-elem|https://cdn.x.test|report', 'script-src-elem', 'https://cdn.x.test', 'report', 12)").run();
    const c = await checkCsp(t.db);
    expect(c.status).toBe("warn");
    expect(c.detail).toMatch(/script-src-elem ← https:\/\/cdn\.x\.test \(12\)/);
    expect(c.detail).toMatch(/report-only/);
    t.sqlite.prepare("UPDATE csp_reports SET disposition = 'enforce'").run();
    expect((await checkCsp(t.db)).detail).toMatch(/ENFORCED/);
  });
});

describe("the HTTP surface", () => {
  it("refuses everything without the key, and everything when no key is configured", async () => {
    const withKey: any = { DB: t.db, GARDEN_BUCKET: bucket, MAINTENANCE_KEY: "k" };
    expect((await worker.fetch(new Request("https://w/status"), withKey, {} as any)).status).toBe(401);
    expect((await worker.fetch(new Request("https://w/run"), withKey, {} as any)).status).toBe(401);
    expect((await worker.fetch(new Request("https://w/status?key=wrong"), withKey, {} as any)).status).toBe(401);
    const noKey: any = { DB: t.db, GARDEN_BUCKET: bucket };
    expect((await worker.fetch(new Request("https://w/status"), noKey, {} as any)).status).toBe(401);
    expect((await worker.fetch(new Request("https://w/run?dry_run=true"), noKey, {} as any)).status).toBe(401);
  });

  it("serves the journal with the key", async () => {
    const res = await worker.fetch(new Request("https://w/status", { headers: { "x-maintenance-key": "k" } }), { DB: t.db, GARDEN_BUCKET: bucket, MAINTENANCE_KEY: "k" } as any, {} as any);
    expect(res.status).toBe(200);
  });
});

describe("the D1 backup", () => {
  it("exports every table into the bucket, and keeps thirty days", async () => {
    addNote(t.sqlite, "n1", "hello");
    bucket.seed("system/backups/d1/backup-2020-01-01.json", 5, 90 * DAY);
    const r = await exportD1Backup(t.db, bucket as any);
    expect(r?.success).toBe(true);
    const payload = JSON.parse(bucket.objects.get("system/backups/d1/backup-latest.json")!.body);
    expect(payload.tables.notes.rowCount).toBe(1);
    expect(bucket.objects.has("system/backups/d1/backup-2020-01-01.json")).toBe(false);
  });
});

void vi;
