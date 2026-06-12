/**
 * Compost worker — deletes expired anonymous notes and their storage.
 *
 * The product promise (pricing page): "Anonymous notes are automatically
 * composted (deleted) after 7 days." The app already *hides* expired notes
 * (every query filters `expires_at > datetime('now')`) — this worker is what
 * actually reclaims the storage.
 *
 * Mirrors Note.destroy() (modules/core/models/Note.ts) without the permission
 * check (cron has no user): R2 content object + R2 attachment objects, then
 * the DB rows. FTS5 (search_index) has no foreign key, so it is cleaned
 * explicitly; edges/attachments/note_views/referrers cascade via FK but are
 * deleted explicitly anyway — D1 FK enforcement is not something to bet
 * storage hygiene on.
 *
 * datetime(expires_at) normalizes both ISO-8601 ("2026-06-18T04:00:00.000Z")
 * and SQL ("2026-06-18 04:00:00") formats before comparison.
 */

const BATCH_SIZE = 100; // notes per batch
const MAX_BATCHES = 20; // safety cap per run (2000 notes/day max)

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(compost(env));
  },
};

async function compost(env) {
  const db = env.DB;
  const bucket = env.GARDEN_BUCKET;

  let totalNotes = 0;
  let totalObjects = 0;

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { results: expired } = await db
      .prepare(
        `SELECT nano_id, content_r2_key FROM notes
         WHERE expires_at IS NOT NULL
           AND datetime(expires_at) <= datetime('now')
         LIMIT ?`,
      )
      .bind(BATCH_SIZE)
      .all();

    if (!expired || expired.length === 0) break;

    for (const note of expired) {
      const nanoId = note.nano_id;

      // 1. R2: note content (if stored there)
      if (note.content_r2_key) {
        try {
          await bucket.delete(note.content_r2_key);
          totalObjects++;
        } catch (err) {
          console.warn(`compost: R2 content delete failed for ${nanoId}:`, err);
        }
      }

      // 2. R2: attachment objects (attachments.id IS the R2 key)
      try {
        const { results: attachments } = await db
          .prepare("SELECT id FROM attachments WHERE nano_id = ?")
          .bind(nanoId)
          .all();
        for (const row of attachments || []) {
          if (!row.id) continue;
          try {
            await bucket.delete(row.id);
            totalObjects++;
          } catch (err) {
            console.warn(`compost: R2 attachment delete failed (${row.id}):`, err);
          }
        }
      } catch (err) {
        console.warn(`compost: attachment lookup failed for ${nanoId}:`, err);
      }

      // 3. DB rows — one batch per note so a single failure can't strand
      //    half-deleted state across notes.
      await db.batch([
        db.prepare("DELETE FROM search_index WHERE nano_id = ?").bind(nanoId),
        db.prepare("DELETE FROM edges WHERE source_id = ?").bind(nanoId),
        db.prepare("DELETE FROM attachments WHERE nano_id = ?").bind(nanoId),
        db.prepare("DELETE FROM note_views WHERE nano_id = ?").bind(nanoId),
        db.prepare("DELETE FROM referrers WHERE nano_id = ?").bind(nanoId),
        db.prepare("DELETE FROM notes WHERE nano_id = ?").bind(nanoId),
      ]);

      totalNotes++;
    }

    if (expired.length < BATCH_SIZE) break; // last page
  }

  console.log(
    `compost: done — ${totalNotes} note(s) composted, ${totalObjects} R2 object(s) deleted`,
  );
  return { notes: totalNotes, objects: totalObjects };
}
