/**
 * Standard Garden — Nightly Maintenance & Compost Worker
 *
 * Runs nightly at 04:00 UTC and keeps the whole service in order:
 *
 *  1. Compost         expired anonymous notes and moderated ones (composted = 1)
 *  2. Backup          the whole D1 database into the bucket (30 days kept)
 *  3. Ledger          rebuild `assets` and `note_assets` from the notes themselves,
 *                     so what the quota counts and what a file is used by cannot drift
 *  4. Sweep           delete files nothing has used for 48 hours (500 a night at most,
 *                     manifest written first), and markdown copies of vanished notes
 *  5. Health          checks of the database, migrations, storage, broken images,
 *                     protected notes, private vectors, leftover rows, and the site
 *                     itself seen from outside
 *  6. Journal         one row in D1 (maintenance_logs) and one file in the bucket,
 *                     and an e-mail if something failed (RESEND_API_KEY + ALERT_EMAIL)
 *
 * Every step is isolated: one that fails is reported and the others still run.
 * The first thing in the journal is therefore never "nothing": a run that cannot
 * finish says where it stopped.
 *
 * HTTP (a MAINTENANCE_KEY secret is required for anything that changes data):
 *   GET  /status                       latest journal entries
 *   GET  /health                       health checks only, nothing changed
 *   POST /run?dry_run=true             the whole run, changing nothing
 *   POST /run?key=...                  the whole run
 */
import {
  chunk,
  isNoteCopy,
  listBucket,
  placeholders,
  scanNotes,
} from "./lib/refs.js";
import { reconcileLedger, sweepAssets, sweepNoteCopies } from "./lib/ledger.js";
import {
  checkAccounts,
  checkBackup,
  checkChildRows,
  checkCsp,
  checkDatabase,
  checkMigrations,
  checkPreviousRun,
  checkPrivateVectors,
  checkProtectedNotes,
  checkRateLimits,
  checkSite,
  checkStorage,
  overall,
} from "./lib/health.js";

const BATCH_SIZE = 100;
const MAX_BATCHES = 20; // 2000 notes max per run
// A note its author deleted waits this long before it is destroyed (the app's
// COMPOST_GRACE_DAYS, modules/core/models/noteTombstone.ts, is the same number).
const DELETED_GRACE_DAYS = 30;
const BACKUP_RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days rolling backup retention

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMaintenance(env, { dryRun: false, trigger: "cron" }));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const dryRun = url.searchParams.get("dry_run") === "true";

    // Everything needs the key, and without a configured key nothing is served:
    // this worker can delete files, so it is never open.
    const given = request.headers.get("x-maintenance-key") || url.searchParams.get("key");
    if (!env.MAINTENANCE_KEY || given !== env.MAINTENANCE_KEY) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    if (path === "/status" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare("SELECT * FROM maintenance_logs ORDER BY executed_at DESC LIMIT 5").all();
        return jsonResponse({ status: "ok", recentLogs: results || [] });
      } catch (err) {
        return jsonResponse({ error: err.message }, 500);
      }
    }

    if (path === "/health" && request.method === "GET") {
      const report = await runMaintenance(env, { dryRun: true, trigger: "http-health" });
      return jsonResponse({ status: report.status, checks: report.checks }, 200);
    }

    if ((path === "/run" || path === "/compost") && (request.method === "POST" || request.method === "GET")) {
      try {
        const report = await runMaintenance(env, { dryRun, trigger: "http" });
        return jsonResponse(report, 200);
      } catch (err) {
        return jsonResponse({ error: err.message, stack: err.stack }, 500);
      }
    }

    return jsonResponse({
      name: "standard-garden-compost",
      version: "1.2.0",
      description: "Nightly maintenance, storage ledger, sweep and health checks",
      routes: ["GET /status", "GET /health", "POST /run?dry_run=true"],
    });
  },
};

/** One step: run it, never let it stop the others. */
async function step(name, errors, fn, fallback) {
  try {
    return await fn();
  } catch (err) {
    errors.push(`${name}: ${err.message}`);
    return fallback;
  }
}

/** Compost expired anonymous notes and moderated notes, in bulk (a few calls per 100 notes). */
async function compostExpired(env, dryRun, errors) {
  const { DB: db, GARDEN_BUCKET: bucket, VECTORIZE: vectors } = env;
  let composted = 0;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const res = await db
      .prepare(
        `SELECT nano_id, content_r2_key FROM notes
         WHERE (expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now'))
            OR (composted = 1 AND (composted_at IS NULL OR datetime(composted_at) <= datetime('now', ?)))
         LIMIT ?`,
      )
      .bind(`-${DELETED_GRACE_DAYS} days`, BATCH_SIZE)
      .all();
    const notes = res.results || [];
    if (!notes.length) break;
    composted += notes.length;
    if (dryRun) break; // a dry run only counts the first page

    const ids = notes.map((n) => n.nano_id);
    const copies = notes.map((n) => n.content_r2_key).filter(Boolean);
    if (bucket && copies.length) await step("compost: R2 copies", errors, () => bucket.delete(copies));
    if (vectors) await step("compost: vectors", errors, () => vectors.deleteByIds(ids));
    // The files these notes used are NOT deleted here: a file can sit in another
    // note too. The ledger step below marks the ones nothing uses any more.
    const statements = [];
    for (const part of chunk(ids, 90)) {
      const marks = placeholders(part.length);
      for (const [table, column] of [
        ["search_index", "nano_id"],
        ["edges", "source_id"],
        ["mycelial_grafts", "source_id"],
        ["attachments", "nano_id"],
        ["note_assets", "nano_id"],
        ["note_views", "nano_id"],
        ["referrers", "nano_id"],
        ["reports", "nano_id"],
        ["notes", "nano_id"],
      ]) {
        statements.push(db.prepare(`DELETE FROM ${table} WHERE ${column} IN (${marks})`).bind(...part));
      }
    }
    for (const part of chunk(statements, 50)) await db.batch(part);
    if (notes.length < BATCH_SIZE) break;
  }
  return composted;
}

async function sendAlert(env, report) {
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL) return false;
  const bad = report.checks.filter((c) => c.status === "fail");
  const lines = [report.summary, "", ...bad.map((c) => `✗ ${c.id}: ${c.detail}`), ...report.errors.map((e) => `! ${e}`)];
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.ALERT_FROM || "Standard Garden <onboarding@resend.dev>",
      to: [env.ALERT_EMAIL],
      subject: `Standard Garden: ${bad.length} check(s) failed`,
      text: lines.join("\n"),
    }),
  });
  return res.ok;
}

/**
 * Executes the full maintenance pipeline.
 */
export async function runMaintenance(env, options = {}) {
  const startTime = Date.now();
  const dryRun = options.dryRun || false;
  const trigger = options.trigger || "manual";
  const db = env.DB;
  const bucket = env.GARDEN_BUCKET;
  const vectors = env.VECTORIZE;
  const fetchImpl = options.fetch || fetch;
  const errors = [];
  const checks = [];

  // Read the previous run before this one writes its own journal entry.
  checks.push(await checkPreviousRun(db));

  // 1. Compost
  const notesComposted = await step("compost", errors, () => compostExpired(env, dryRun, errors), 0);

  // 2. Backup first among the heavy steps: it is the one that must not be starved.
  const d1Backup = bucket && db
    ? await step("backup", errors, () => exportD1Backup(db, bucket, { dryRun }), null)
    : null;

  // 3. Read the bucket and the notes once; the next steps all work from these.
  const objects = bucket ? await step("list bucket", errors, () => listBucket(bucket), null) : null;
  const scan = await step("scan notes", errors, () => scanNotes(db), null);

  let reconcile = null;
  let sweep = { candidates: 0, removed: 0, bytes: 0, sample: [], manifestKey: null };
  let noteCopies = { removed: 0, bytes: 0, sample: [] };
  if (objects && scan) {
    reconcile = await step("ledger", errors, () => reconcileLedger({ db, objects, scan, dryRun }), null);
    if (reconcile) {
      sweep = await step("sweep", errors, () => sweepAssets({ db, bucket, objects, scan, dryRun }), sweep);
      noteCopies = await step("sweep note copies", errors, () => sweepNoteCopies({ db, bucket, objects, scan, dryRun }), noteCopies);
    }
  }

  // 5. Health
  checks.push(await checkDatabase(db));
  checks.push(await checkMigrations(db));
  checks.push(checkBackup(d1Backup));
  if (objects && scan && reconcile) checks.push(...checkStorage({ objects, scan, reconcile, sweep, noteCopies }));
  else checks.push({ id: "storage", status: "fail", detail: "the bucket or the notes could not be read: " + errors.join("; ") });
  checks.push(await checkChildRows(db, { dryRun }));
  checks.push(await checkRateLimits(db, { dryRun }));
  if (scan) checks.push(await checkProtectedNotes(scan, vectors));
  checks.push(await checkPrivateVectors(db, vectors));
  checks.push(await checkAccounts(db));
  checks.push(await checkSite(db, fetchImpl));
  checks.push(await checkCsp(db));

  let dbNotesCount = 0;
  let dbUsersCount = 0;
  try {
    dbNotesCount = Number((await db.prepare("SELECT COUNT(*) AS count FROM notes WHERE composted = 0").first())?.count || 0);
    dbUsersCount = Number((await db.prepare('SELECT COUNT(*) AS count FROM "user"').first())?.count || 0);
  } catch (err) {
    errors.push(`counts: ${err.message}`);
  }

  const durationMs = Date.now() - startTime;
  const bytesReclaimed = (sweep.bytes || 0) + (noteCopies.bytes || 0);
  const purged = (sweep.removed || 0) + (noteCopies.removed || 0);
  const status = errors.length >= 3 ? "error" : overall(checks) === "error" ? "error" : errors.length || overall(checks) === "warning" ? "warning" : "success";
  const failed = checks.filter((c) => c.status === "fail").length;
  const warned = checks.filter((c) => c.status === "warn").length;
  const summary =
    `${dryRun ? "[DRY RUN] " : ""}Maintenance in ${durationMs} ms: ${notesComposted} note(s) composted, ` +
    `${purged} stray file(s) swept (${formatBytes(bytesReclaimed)}), ${checks.length} checks: ${failed} failed, ${warned} warning(s). ` +
    `${dbNotesCount} active note(s), ${dbUsersCount} user(s).`;

  const report = {
    executed_at: new Date().toISOString(),
    trigger,
    dryRun,
    status,
    summary,
    metrics: {
      notesComposted,
      r2ObjectsPurged: purged,
      bytesReclaimed,
      formattedReclaimed: formatBytes(bytesReclaimed),
      dbNotesCount,
      dbUsersCount,
      d1Backup,
      reconcile: reconcile ? { ...reconcile, missingFiles: reconcile.missingFiles.slice(0, 20) } : null,
      sweep,
      noteCopies,
      durationMs,
    },
    checks,
    errors,
  };

  // 6. Journal
  if (!dryRun) {
    try {
      await db
        .prepare(
          `INSERT INTO maintenance_logs (
             executed_at, job_type, notes_composted, r2_objects_purged,
             bytes_reclaimed, db_notes_count, db_users_count, status, summary, details_json
           ) VALUES (datetime('now'), 'nightly_maintenance', ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(notesComposted, purged, bytesReclaimed, dbNotesCount, dbUsersCount, status, summary, JSON.stringify(report))
        .run();
    } catch (err) {
      console.error("compost: Failed to record maintenance log in D1:", err);
    }
    if (bucket) {
      try {
        const reportJson = JSON.stringify(report, null, 2);
        const dateStr = new Date().toISOString().split("T")[0];
        await bucket.put("system/maintenance-latest.json", reportJson, { httpMetadata: { contentType: "application/json" } });
        await bucket.put(`system/logs/maintenance-${dateStr}.json`, reportJson, { httpMetadata: { contentType: "application/json" } });
      } catch (err) {
        console.error("compost: Failed to upload maintenance report to R2:", err);
      }
    }
    if (status === "error") {
      try {
        await sendAlert(env, report);
      } catch (err) {
        console.error("compost: alert failed:", err);
      }
    }
  }

  console.log(`compost: ${summary}`);
  return report;
}

/**
 * Exports complete D1 database schema and tables into R2
 * with 30-day rolling retention.
 */
export async function exportD1Backup(db, bucket, options = {}) {
  const dryRun = options.dryRun || false;
  if (!bucket || !db) return null;

  try {
    // 1. Discover all application tables from sqlite_master
    let tableRows = [];
    try {
      const res = await db
        .prepare(
          `SELECT name, sql FROM sqlite_master 
           WHERE type = 'table' 
             AND name NOT LIKE 'sqlite_%' 
             AND name NOT LIKE '_cf_%'
             AND sql IS NOT NULL
           ORDER BY name ASC`
        )
        .all();
      tableRows = res.results || [];
    } catch (err) {
      return { success: false, error: `Failed to list tables: ${err.message}` };
    }

    const tables = {};
    let totalRows = 0;

    for (const table of tableRows) {
      const tableName = table.name;
      // Skip FTS internal virtual table components if any
      if (tableName.includes("_fts_") || tableName.endsWith("_fts")) {
        continue;
      }

      try {
        const { results: rows } = await db
          .prepare(`SELECT * FROM "${tableName}"`)
          .all();

        const rowList = rows || [];
        totalRows += rowList.length;

        tables[tableName] = {
          schema: table.sql,
          rowCount: rowList.length,
          rows: rowList,
        };
      } catch (err) {
        console.warn(`compost: Could not export table ${tableName}:`, err.message);
      }
    }

    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const timestampStr = now.toISOString();

    const backupPayload = {
      version: "1.0",
      exported_at: timestampStr,
      tableCount: Object.keys(tables).length,
      totalRowCount: totalRows,
      tables,
    };

    const backupJson = JSON.stringify(backupPayload, null, 2);
    const backupSizeBytes = new TextEncoder().encode(backupJson).length;

    if (!dryRun) {
      // 2. Put to R2
      await bucket.put(`system/backups/d1/backup-${dateStr}.json`, backupJson, {
        httpMetadata: { contentType: "application/json" },
        customMetadata: {
          exportedAt: timestampStr,
          tableCount: String(Object.keys(tables).length),
          totalRowCount: String(totalRows),
          sizeBytes: String(backupSizeBytes),
        },
      });

      await bucket.put("system/backups/d1/backup-latest.json", backupJson, {
        httpMetadata: { contentType: "application/json" },
      });

      // 3. 30-day rolling retention cleanup of old backups
      let cursor = undefined;
      const cutoffTime = Date.now() - BACKUP_RETENTION_MS;
      do {
        const list = await bucket.list({ prefix: "system/backups/d1/backup-", cursor, limit: 100 });
        for (const obj of list.objects || []) {
          if (obj.key === "system/backups/d1/backup-latest.json") continue;
          const uploadedTime = obj.uploaded ? obj.uploaded.getTime() : 0;
          if (uploadedTime > 0 && uploadedTime < cutoffTime) {
            await bucket.delete(obj.key);
          }
        }
        cursor = list.truncated ? list.cursor : undefined;
      } while (cursor);
    }

    return {
      success: true,
      tablesExported: Object.keys(tables).length,
      totalRows,
      backupSizeBytes,
      key: `system/backups/d1/backup-${dateStr}.json`,
    };
  } catch (err) {
    console.error("compost: D1 backup export failed:", err);
    return {
      success: false,
      error: err.message,
    };
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}
