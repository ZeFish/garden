/**
 * Standard Garden — Nightly Maintenance & Compost Worker
 *
 * Runs nightly at 04:00 UTC (midnight EST) to preserve ecosystem health:
 * 1. Composts expired anonymous notes (> 7 days) and moderated notes (composted = 1).
 * 2. Purges orphaned R2 objects (attachments/images not referenced by any active note).
 *    Safety guard: Objects younger than 24h are never deleted.
 * 3. Captures a database and storage health snapshot.
 * 4. Writes a daily health journal to D1 (maintenance_logs) and R2 (system/maintenance-latest.json).
 *
 * Can also be triggered via HTTP:
 *   GET  /status                -> Returns latest health status from D1 & R2
 *   POST /run[?dry_run=true]    -> Runs maintenance (optionally simulating deletions)
 */

const BATCH_SIZE = 100;
const MAX_BATCHES = 20; // 2000 notes max per run
const PROTECTED_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const BACKUP_RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days rolling backup retention

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMaintenance(env, { dryRun: false, trigger: "cron" }));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Optional authentication check if MAINTENANCE_KEY is configured
    if (env.MAINTENANCE_KEY) {
      const authHeader = request.headers.get("x-maintenance-key") || url.searchParams.get("key");
      if (authHeader !== env.MAINTENANCE_KEY) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
    }

    if (path === "/status" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          "SELECT * FROM maintenance_logs ORDER BY executed_at DESC LIMIT 5"
        ).all();
        return jsonResponse({
          status: "ok",
          recentLogs: results || []
        });
      } catch (err) {
        return jsonResponse({ error: err.message }, 500);
      }
    }

    if ((path === "/run" || path === "/compost") && (request.method === "POST" || request.method === "GET")) {
      const dryRun = url.searchParams.get("dry_run") === "true";
      try {
        const report = await runMaintenance(env, { dryRun, trigger: "http" });
        return jsonResponse(report, 200);
      } catch (err) {
        return jsonResponse({ error: err.message, stack: err.stack }, 500);
      }
    }

    return jsonResponse({
      name: "standard-garden-compost",
      version: "1.1.0",
      description: "Nightly maintenance, compost & orphan R2 cleaner",
      routes: ["GET /status", "POST /run?dry_run=true"]
    });
  }
};

/**
 * Executes full maintenance pipeline
 */
export async function runMaintenance(env, options = {}) {
  const startTime = Date.now();
  const dryRun = options.dryRun || false;
  const trigger = options.trigger || "manual";
  const db = env.DB;
  const bucket = env.GARDEN_BUCKET;

  let totalNotesComposted = 0;
  let totalCompostBytes = 0;
  let totalOrphansPurged = 0;
  let totalOrphanBytes = 0;
  const errors = [];

  // ──────────────────────────────────────────────────────────────────────────
  // 1. Compost Expired Anonymous Notes & Moderated Notes
  // ──────────────────────────────────────────────────────────────────────────
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    let expired = [];
    try {
      const res = await db
        .prepare(
          `SELECT nano_id, content_r2_key FROM notes
           WHERE (expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now'))
              OR composted = 1
           LIMIT ?`
        )
        .bind(BATCH_SIZE)
        .all();
      expired = res.results || [];
    } catch (err) {
      errors.push(`Failed to query expired notes: ${err.message}`);
      break;
    }

    if (!expired || expired.length === 0) break;

    for (const note of expired) {
      const nanoId = note.nano_id;

      // 1.1 R2: note content object
      if (note.content_r2_key && bucket) {
        try {
          const head = await bucket.head(note.content_r2_key);
          if (head) totalCompostBytes += head.size || 0;
          if (!dryRun) {
            await bucket.delete(note.content_r2_key);
          }
        } catch (err) {
          errors.push(`R2 content delete failed for ${nanoId}: ${err.message}`);
        }
      }

      // 1.2 R2: note attachments
      try {
        const { results: attachments } = await db
          .prepare("SELECT id FROM attachments WHERE nano_id = ?")
          .bind(nanoId)
          .all();

        for (const row of attachments || []) {
          if (!row.id || !bucket) continue;
          try {
            const head = await bucket.head(row.id);
            if (head) totalCompostBytes += head.size || 0;
            if (!dryRun) {
              await bucket.delete(row.id);
            }
          } catch (err) {
            errors.push(`R2 attachment delete failed (${row.id}): ${err.message}`);
          }
        }
      } catch (err) {
        errors.push(`Attachment lookup failed for ${nanoId}: ${err.message}`);
      }

      // 1.3 Vectorize: purge embeddings if binding exists
      if (env.VECTORIZE && !dryRun) {
        try {
          await env.VECTORIZE.deleteByIds([nanoId]);
        } catch (err) {
          errors.push(`Vectorize delete failed for ${nanoId}: ${err.message}`);
        }
      }

      // 1.4 DB rows: cascading cleanup
      if (!dryRun) {
        try {
          await db.batch([
            db.prepare("DELETE FROM search_index WHERE nano_id = ?").bind(nanoId),
            db.prepare("DELETE FROM edges WHERE source_id = ?").bind(nanoId),
            db.prepare("DELETE FROM mycelial_grafts WHERE source_id = ?").bind(nanoId),
            db.prepare("DELETE FROM attachments WHERE nano_id = ?").bind(nanoId),
            db.prepare("DELETE FROM note_views WHERE nano_id = ?").bind(nanoId),
            db.prepare("DELETE FROM referrers WHERE nano_id = ?").bind(nanoId),
            db.prepare("DELETE FROM reports WHERE nano_id = ?").bind(nanoId),
            db.prepare("DELETE FROM notes WHERE nano_id = ?").bind(nanoId),
          ]);
        } catch (err) {
          errors.push(`DB cleanup failed for note ${nanoId}: ${err.message}`);
        }
      }

      totalNotesComposted++;
    }

    if (expired.length < BATCH_SIZE) break;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Scan & Purge Orphan R2 Objects
  // ──────────────────────────────────────────────────────────────────────────
  if (bucket) {
    try {
      // 2.1 Build active keys lookup sets from D1
      const activeKeys = new Set();

      const { results: noteKeys } = await db
        .prepare("SELECT DISTINCT content_r2_key FROM notes WHERE content_r2_key IS NOT NULL")
        .all();
      for (const row of noteKeys || []) {
        if (row.content_r2_key) activeKeys.add(row.content_r2_key);
      }

      const { results: attachmentKeys } = await db
        .prepare("SELECT DISTINCT id FROM attachments WHERE id IS NOT NULL")
        .all();
      for (const row of attachmentKeys || []) {
        if (row.id) activeKeys.add(row.id);
      }

      // 2.2 List bucket objects and detect unreferenced ones
      let cursor = undefined;
      const now = Date.now();

      do {
        const list = await bucket.list({ cursor, limit: 1000 });
        for (const obj of list.objects || []) {
          // Guard: Preserve system files and logs
          if (obj.key.startsWith("system/") || obj.key.startsWith("_")) {
            continue;
          }

          // Safety guard: Never delete files uploaded less than 24 hours ago
          const uploadedTime = obj.uploaded ? obj.uploaded.getTime() : 0;
          if (now - uploadedTime < PROTECTED_AGE_MS) {
            continue;
          }

          // If the key is not in active note or attachment records
          if (!activeKeys.has(obj.key)) {
            // Secondary safety check: check if key is embedded in any note's markdown body
            // `instr`, not `LIKE`: D1 rejects a LIKE pattern over 50 bytes
            // ("pattern too complex") and a file key is longer than that, which
            // aborted this whole scan at its first candidate.
            const { results: contentMatches } = await db
              .prepare("SELECT nano_id FROM notes WHERE instr(content, ?) > 0 LIMIT 1")
              .bind(obj.key)
              .all();

            if (contentMatches && contentMatches.length > 0) {
              // Still actively referenced inside text, skip!
              continue;
            }

            // Confirmed orphan!
            if (!dryRun) {
              await bucket.delete(obj.key);
            }
            totalOrphansPurged++;
            totalOrphanBytes += obj.size || 0;
          }
        }

        cursor = list.truncated ? list.cursor : undefined;
      } while (cursor);
    } catch (err) {
      errors.push(`R2 orphan scan error: ${err.message}`);
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Platform Health Snapshot
  // ──────────────────────────────────────────────────────────────────────────
  let dbNotesCount = 0;
  let dbUsersCount = 0;
  try {
    const notesCountRow = await db.prepare("SELECT COUNT(*) as count FROM notes WHERE composted = 0").first();
    dbNotesCount = notesCountRow ? Number(notesCountRow.count) : 0;

    const usersCountRow = await db.prepare("SELECT COUNT(*) as count FROM user").first();
    dbUsersCount = usersCountRow ? Number(usersCountRow.count) : 0;
  } catch (err) {
    errors.push(`Health snapshot count error: ${err.message}`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. Automated D1 Database Backup (30-day rolling retention in R2)
  // ──────────────────────────────────────────────────────────────────────────
  let d1Backup = null;
  if (bucket && db) {
    try {
      d1Backup = await exportD1Backup(db, bucket, { dryRun });
      if (d1Backup && !d1Backup.success && d1Backup.error) {
        errors.push(`D1 backup export error: ${d1Backup.error}`);
      }
    } catch (err) {
      errors.push(`D1 backup failed: ${err.message}`);
    }
  }

  const durationMs = Date.now() - startTime;
  const totalBytesReclaimed = totalCompostBytes + totalOrphanBytes;
  const status = errors.length === 0 ? "success" : errors.length < 3 ? "warning" : "error";
  const backupSummary = d1Backup?.success
    ? `D1 backup: ${d1Backup.tablesExported} tables (${formatBytes(d1Backup.backupSizeBytes)})`
    : dryRun
      ? "D1 backup: simulated"
      : "D1 backup: skipped/failed";
  const summary = `${dryRun ? "[DRY RUN] " : ""}Maintenance completed in ${durationMs}ms: ${totalNotesComposted} note(s) composted, ${totalOrphansPurged} orphan R2 object(s) purged, ${formatBytes(totalBytesReclaimed)} reclaimed. ${backupSummary}. Database has ${dbNotesCount} active note(s) across ${dbUsersCount} user(s).`;

  const report = {
    executed_at: new Date().toISOString(),
    trigger,
    dryRun,
    status,
    summary,
    metrics: {
      notesComposted: totalNotesComposted,
      r2ObjectsPurged: totalOrphansPurged,
      bytesReclaimed: totalBytesReclaimed,
      formattedReclaimed: formatBytes(totalBytesReclaimed),
      dbNotesCount,
      dbUsersCount,
      d1Backup,
      durationMs
    },
    errors
  };

  // ──────────────────────────────────────────────────────────────────────────
  // 5. Record Daily Health Journal (D1 & R2)
  // ──────────────────────────────────────────────────────────────────────────
  if (!dryRun) {
    // 5.1 Write to D1 maintenance_logs table
    try {
      await db
        .prepare(
          `INSERT INTO maintenance_logs (
             executed_at, job_type, notes_composted, r2_objects_purged,
             bytes_reclaimed, db_notes_count, db_users_count, status, summary, details_json
           ) VALUES (datetime('now'), 'nightly_maintenance', ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          totalNotesComposted,
          totalOrphansPurged,
          totalBytesReclaimed,
          dbNotesCount,
          dbUsersCount,
          status,
          summary,
          JSON.stringify(report)
        )
        .run();
    } catch (err) {
      console.error("compost: Failed to record maintenance log in D1:", err);
    }

    // 5.2 Write latest health snapshot and daily archive to R2
    if (bucket) {
      try {
        const reportJson = JSON.stringify(report, null, 2);
        const dateStr = new Date().toISOString().split("T")[0];

        await bucket.put("system/maintenance-latest.json", reportJson, {
          httpMetadata: { contentType: "application/json" }
        });
        await bucket.put(`system/logs/maintenance-${dateStr}.json`, reportJson, {
          httpMetadata: { contentType: "application/json" }
        });
      } catch (err) {
        console.error("compost: Failed to upload maintenance report to R2:", err);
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
