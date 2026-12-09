/**
 * The storage ledger and the sweep.
 *
 *   assets       one row per uploaded file (size, owner, orphaned_at)
 *   note_assets  which files each note refers to
 *
 * Both are rebuilt from the notes themselves every night, so they cannot drift:
 * the notes are the truth, the tables are a fast copy of it. The sweep is the
 * only place a file is ever deleted, and only after a grace period.
 */
import { chunk, isNoteCopy, isUpload, ownerOf, placeholders } from "./refs.js";

const DAY = 24 * 60 * 60 * 1000;
// An unused file waits this long before it can go. A photo can be cited only by a
// note the server never sees (a private journal that keeps the hosted address), so
// the wait is a month: long enough to notice and bring it back, short enough to
// not keep what nobody wants.
export const GRACE_MS = 30 * DAY;
export const MIN_AGE_MS = DAY; // and nothing younger than this is ever judged
export const NOTE_COPY_GRACE_MS = 7 * DAY;
export const MAX_SWEEP = 500; // objects removed per night (a bug can never empty the bucket)

const iso = (ms) => new Date(ms).toISOString();

/** Run statements in batches of 50 (one call each). */
async function runBatches(db, statements) {
  for (const part of chunk(statements, 50)) await db.batch(part);
}

/**
 * Bring the ledger and the references in line with the notes and the bucket.
 * Returns what it found; with `dryRun` it changes nothing.
 */
export async function reconcileLedger({ db, objects, scan, now = Date.now(), dryRun = false }) {
  const uploads = objects.filter((o) => isUpload(o.key));
  const inBucket = new Map(uploads.map((o) => [o.key, o]));

  const ledger = new Map(
    ((await db.prepare("SELECT key, size, orphaned_at FROM assets").all()).results || []).map((r) => [r.key, r]),
  );
  const existingRefs = new Set(
    ((await db.prepare("SELECT nano_id, asset_key FROM note_assets").all()).results || []).map((r) => `${r.nano_id}\u0000${r.asset_key}`),
  );

  const statements = [];
  const report = {
    uploadsInBucket: uploads.length,
    ledgerRows: ledger.size,
    registered: 0, // in the bucket, not in the ledger yet
    resized: 0, // size in the ledger was wrong
    gone: 0, // in the ledger, no longer in the bucket
    refsAdded: 0,
    refsRemoved: 0,
    newlyOrphaned: 0,
    inUseAgain: 0,
    missingFiles: [], // named by a note, not in the bucket: a broken image
  };

  // 1. files in the bucket that the ledger does not know, or knows wrongly
  for (const o of uploads) {
    const row = ledger.get(o.key);
    if (!row) {
      report.registered += 1;
      statements.push(
        db
          .prepare("INSERT OR IGNORE INTO assets (key, owner_id, size, created_at) VALUES (?, ?, ?, ?)")
          .bind(o.key, ownerOf(o.key), o.size, iso(o.uploaded || now)),
      );
    } else if (Number(row.size) !== o.size) {
      report.resized += 1;
      statements.push(db.prepare("UPDATE assets SET size = ? WHERE key = ?").bind(o.size, o.key));
    }
  }

  // 2. ledger rows whose file has gone
  const goneKeys = [...ledger.keys()].filter((k) => !inBucket.has(k));
  report.gone = goneKeys.length;
  for (const part of chunk(goneKeys, 90)) {
    statements.push(db.prepare(`DELETE FROM assets WHERE key IN (${placeholders(part.length)})`).bind(...part));
  }

  // 3. references: what each note names now, against what the table says
  const wanted = new Set();
  for (const [nanoId, keys] of scan.refsByNote) for (const k of keys) wanted.add(`${nanoId}\u0000${k}`);
  for (const pair of wanted) {
    if (existingRefs.has(pair)) continue;
    const [nanoId, key] = pair.split("\u0000");
    report.refsAdded += 1;
    statements.push(db.prepare("INSERT OR IGNORE INTO note_assets (nano_id, asset_key) VALUES (?, ?)").bind(nanoId, key));
  }
  for (const pair of existingRefs) {
    if (wanted.has(pair)) continue;
    const [nanoId, key] = pair.split("\u0000");
    report.refsRemoved += 1;
    statements.push(db.prepare("DELETE FROM note_assets WHERE nano_id = ? AND asset_key = ?").bind(nanoId, key));
  }

  // 4. which files are in use, which are orphaned (and since when)
  const toMark = [];
  const toClear = [];
  for (const o of uploads) {
    const row = ledger.get(o.key);
    const used = scan.referenced.has(o.key);
    if (used && row?.orphaned_at) toClear.push(o.key);
    if (!used && !row?.orphaned_at) toMark.push(o.key);
  }
  report.newlyOrphaned = toMark.length;
  report.inUseAgain = toClear.length;
  for (const part of chunk(toMark, 90)) {
    statements.push(db.prepare(`UPDATE assets SET orphaned_at = ? WHERE key IN (${placeholders(part.length)})`).bind(iso(now), ...part));
  }
  for (const part of chunk(toClear, 90)) {
    statements.push(db.prepare(`UPDATE assets SET orphaned_at = NULL WHERE key IN (${placeholders(part.length)})`).bind(...part));
  }

  // 5. broken images: a note names a file the bucket does not have
  const everyKey = new Set(objects.map((o) => o.key));
  for (const key of scan.referenced) {
    if (!everyKey.has(key)) report.missingFiles.push(key);
  }

  if (!dryRun) {
    // A file and its ledger row must exist before a reference to it is written.
    await runBatches(db, statements);
  }
  report.statements = statements.length;
  return report;
}

/**
 * Delete the files nothing has used for a while. A file goes only if ALL hold:
 * it is in the ledger as orphaned for more than the grace period, no note names
 * it right now (read from the notes, not from a table), and it is more than a
 * day old. At most MAX_SWEEP a night, and what was removed is written to the
 * bucket first, so there is always a record.
 */
export async function sweepAssets({ db, bucket, objects, scan, now = Date.now(), dryRun = false, max = MAX_SWEEP }) {
  const byKey = new Map(objects.map((o) => [o.key, o]));
  const { results } = await db
    .prepare("SELECT key, size, orphaned_at FROM assets WHERE orphaned_at IS NOT NULL AND orphaned_at <= ? ORDER BY orphaned_at LIMIT ?")
    .bind(iso(now - GRACE_MS), max * 2)
    .all();

  const doomed = [];
  for (const row of results || []) {
    if (doomed.length >= max) break;
    if (scan.referenced.has(row.key)) continue; // used again since: the next reconcile clears it
    const obj = byKey.get(row.key);
    if (obj && now - obj.uploaded < MIN_AGE_MS) continue;
    doomed.push({ key: row.key, size: obj ? obj.size : Number(row.size) || 0, inBucket: !!obj });
  }

  const bytes = doomed.reduce((n, d) => n + d.size, 0);
  const sweep = { candidates: (results || []).length, removed: doomed.length, bytes, sample: doomed.slice(0, 10).map((d) => d.key), manifestKey: null };
  if (dryRun || doomed.length === 0) return sweep;

  const manifestKey = `system/sweeps/sweep-${iso(now).replace(/[:.]/g, "-")}.json`;
  await bucket.put(manifestKey, JSON.stringify({ at: iso(now), removed: doomed }, null, 2), {
    httpMetadata: { contentType: "application/json" },
  });
  sweep.manifestKey = manifestKey;

  const keys = doomed.map((d) => d.key);
  for (const part of chunk(keys, 1000)) await bucket.delete(part);
  const statements = [];
  for (const part of chunk(keys, 90)) {
    const marks = placeholders(part.length);
    statements.push(db.prepare(`DELETE FROM assets WHERE key IN (${marks})`).bind(...part));
    statements.push(db.prepare(`DELETE FROM attachments WHERE id IN (${marks})`).bind(...part));
  }
  await runBatches(db, statements);
  return sweep;
}

/** The note id a markdown copy belongs to: `<id>.md`, `<folder>/<id>.md` or `<owner>/<id>/content.md`. */
export function copyOwnerIds(key) {
  const parts = key.replace(/\.md$/, "").split("/");
  const last = parts[parts.length - 1];
  return last === "content" && parts.length > 1 ? [parts[parts.length - 2]] : [last];
}

/**
 * Markdown copies in the bucket of notes that no longer exist. A copy is kept
 * if its name matches any note that exists (even when that note's
 * `content_r2_key` points elsewhere): only a copy no note can claim is stray.
 */
export async function sweepNoteCopies({ db, bucket, objects, scan, now = Date.now(), dryRun = false, max = MAX_SWEEP }) {
  const doomed = objects
    .filter((o) => isNoteCopy(o.key) && !o.key.startsWith("system/") && !scan.contentKeys.has(o.key))
    .filter((o) => !copyOwnerIds(o.key).some((id) => scan.noteIds.has(id)))
    .filter((o) => now - o.uploaded >= NOTE_COPY_GRACE_MS)
    .slice(0, max);
  const result = { removed: doomed.length, bytes: doomed.reduce((n, d) => n + d.size, 0), sample: doomed.slice(0, 5).map((d) => d.key) };
  if (dryRun || doomed.length === 0) return result;
  for (const part of chunk(doomed.map((d) => d.key), 1000)) await bucket.delete(part);
  return result;
}
