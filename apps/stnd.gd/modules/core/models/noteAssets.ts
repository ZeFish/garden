/**
 * Which files a note uses, and the storage ledger.
 *
 *   assets       one row per file in the bucket (size, owner), written on upload
 *   note_assets  which files each note refers to, recomputed on every write
 *
 * The request path never deletes a file. When a note stops using one, the file
 * is only MARKED (`assets.orphaned_at`); the nightly sweep in workers/compost
 * deletes it after a grace period if nothing refers to it by then. That keeps
 * deletion in one place, and lets a file that moves between two notes in the
 * same publish (the plugin may still believe it is uploaded) come back unharmed.
 */
/** `/cdn/_s/<exp>.<sig>/<key>` → `<key>`: a signed path names the same file. */
const SIGNED = /\/cdn\/_s\/\d+\.[A-Za-z0-9_-]+\//g;

/** `/cdn/<key>` in text or frontmatter. */
const CDN_URL = /\/cdn\/([^\s"'<>?#)\]\\]+)/g;

/** The files a note's text and frontmatter name, as bucket keys (percent-encoding undone). */
export function extractAssetKeys(content: string | null | undefined): Set<string> {
  const text = String(content || "").replace(SIGNED, "/cdn/");
  const keys = new Set<string>();
  for (const m of text.matchAll(CDN_URL)) {
    let key = m[1];
    try {
      key = decodeURIComponent(key);
    } catch {
      /* a stray %: the raw form is the key */
    }
    // Only real files: an owner folder and a path under it; never the system's own.
    if (key.includes("/") && !key.startsWith("system/") && !key.startsWith("_")) keys.add(key);
  }
  return keys;
}

/** Compare the keys a note had with the keys it has now. */
export function diffKeys(before: Iterable<string>, after: Iterable<string>) {
  const b = new Set(before);
  const a = new Set(after);
  return {
    added: [...a].filter((k) => !b.has(k)),
    removed: [...b].filter((k) => !a.has(k)),
    keep: [...a].filter((k) => b.has(k)),
  };
}

const chunk = <T,>(items: T[], size: number) => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/**
 * Record the files `content` refers to for note `nanoId`, and mark the files it
 * no longer refers to (when no other note does) as orphaned. Never throws:
 * a ledger hiccup must not fail a publish.
 */
export async function syncNoteAssets(
  db: any,
  nanoId: string,
  content: string | null | undefined,
): Promise<{ added: number; removed: number } | null> {
  if (!db || !nanoId) return null;
  try {
    const now = new Date().toISOString();
    const current = extractAssetKeys(content);
    const { results } = await db.prepare("SELECT asset_key FROM note_assets WHERE nano_id = ?").bind(nanoId).all();
    const { added, removed } = diffKeys((results || []).map((r: any) => r.asset_key), current);

    const statements: any[] = [];
    for (const key of added) {
      statements.push(db.prepare("INSERT OR IGNORE INTO note_assets (nano_id, asset_key) VALUES (?, ?)").bind(nanoId, key));
      // Referred to again: no longer a candidate for the sweep.
      statements.push(db.prepare("UPDATE assets SET orphaned_at = NULL WHERE key = ?").bind(key));
    }
    for (const key of removed) {
      statements.push(db.prepare("DELETE FROM note_assets WHERE nano_id = ? AND asset_key = ?").bind(nanoId, key));
    }
    for (const part of chunk(statements, 50)) await db.batch(part);

    // A removed file with no other note left is orphaned as of now.
    for (const key of removed) {
      await db
        .prepare(
          `UPDATE assets SET orphaned_at = COALESCE(orphaned_at, ?)
           WHERE key = ? AND NOT EXISTS (SELECT 1 FROM note_assets WHERE asset_key = ?)`,
        )
        .bind(now, key, key)
        .run();
    }
    return { added: added.length, removed: removed.length };
  } catch (e) {
    console.warn("syncNoteAssets failed:", e);
    return null;
  }
}

/** A note is gone: forget its references and mark the files nothing else uses. */
export async function releaseNoteAssets(db: any, nanoId: string): Promise<void> {
  if (!db || !nanoId) return;
  try {
    const now = new Date().toISOString();
    const { results } = await db.prepare("SELECT asset_key FROM note_assets WHERE nano_id = ?").bind(nanoId).all();
    await db.prepare("DELETE FROM note_assets WHERE nano_id = ?").bind(nanoId).run();
    for (const row of results || []) {
      await db
        .prepare(
          `UPDATE assets SET orphaned_at = COALESCE(orphaned_at, ?)
           WHERE key = ? AND NOT EXISTS (SELECT 1 FROM note_assets WHERE asset_key = ?)`,
        )
        .bind(now, row.asset_key, row.asset_key)
        .run();
    }
  } catch (e) {
    console.warn("releaseNoteAssets failed:", e);
  }
}

/** Write (or refresh) a file's row in the ledger. */
export async function recordAsset(
  db: any,
  asset: { key: string; ownerId: string; size: number; contentType?: string | null },
): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        `INSERT INTO assets (key, owner_id, size, content_type, created_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET size = excluded.size, content_type = COALESCE(excluded.content_type, content_type)`,
      )
      .bind(asset.key, asset.ownerId, asset.size || 0, asset.contentType ?? null)
      .run();
  } catch (e) {
    console.warn("recordAsset failed:", e);
  }
}
