// A note the author deletes is not destroyed: it keeps its row (composted = 1)
// and its files for a grace period, hidden from every listing and from the
// public page, and the nightly compost worker destroys it once `composted_at`
// is old enough. Writing the note again before then brings it back.

/** How long a deleted note waits before it is destroyed (the worker uses the same number). */
export const COMPOST_GRACE_DAYS = 30;

const now = () => new Date().toISOString();

/**
 * Hide a note without destroying it. Its search entries and links go (so it no
 * longer surfaces anywhere); the note, its text and its files stay.
 */
export async function softDelete(db: any, ownerId: string, nanoId: string): Promise<boolean> {
  const res = await db
    .prepare("UPDATE notes SET composted = 1, composted_at = ? WHERE nano_id = ? AND owner_id = ? AND composted = 0")
    .bind(now(), nanoId, ownerId)
    .run();
  if (!(res?.meta?.changes > 0)) return false;
  await db.batch([
    db.prepare("DELETE FROM search_index WHERE nano_id = ?").bind(nanoId),
    db.prepare("DELETE FROM edges WHERE source_id = ?").bind(nanoId),
    db.prepare("DELETE FROM mycelial_grafts WHERE source_id = ?").bind(nanoId),
  ]);
  return true;
}

/**
 * Bring back the author's deleted note that a write is addressed to: by its
 * short id, or by its address when no live note holds it. Returns its nano_id,
 * or null when nothing was brought back. Only a deletion by the author (dated)
 * can be undone: a moderator's removal stays removed.
 */
export async function restoreDeleted(
  db: any,
  ownerId: string,
  { nanoId, slug }: { nanoId?: string | null; slug?: string | null },
): Promise<string | null> {
  let row: any = null;
  if (nanoId) {
    row = await db
      .prepare("SELECT nano_id FROM notes WHERE nano_id = ? AND owner_id = ? AND composted = 1 AND composted_at IS NOT NULL")
      .bind(nanoId, ownerId)
      .first();
  }
  if (!row && slug != null) {
    const live = await db
      .prepare("SELECT 1 AS x FROM notes WHERE owner_id = ? AND slug = ? AND composted = 0")
      .bind(ownerId, slug)
      .first();
    if (!live) {
      row = await db
        .prepare(
          "SELECT nano_id FROM notes WHERE owner_id = ? AND slug = ? AND composted = 1 AND composted_at IS NOT NULL ORDER BY composted_at DESC LIMIT 1",
        )
        .bind(ownerId, slug)
        .first();
    }
  }
  if (!row) return null;
  await db.prepare("UPDATE notes SET composted = 0, composted_at = NULL WHERE nano_id = ?").bind(row.nano_id).run();
  return row.nano_id;
}

/** The author's deleted notes still waiting: what a client needs to know a deletion happened. */
export async function listDeleted(db: any, ownerId: string): Promise<{ slug: string; nano_id: string; deleted_at: string }[]> {
  const { results } = await db
    .prepare("SELECT slug, nano_id, composted_at FROM notes WHERE owner_id = ? AND composted = 1 AND composted_at IS NOT NULL")
    .bind(ownerId)
    .all();
  return (results || []).map((r: any) => ({ slug: r.slug || "", nano_id: r.nano_id, deleted_at: r.composted_at }));
}
