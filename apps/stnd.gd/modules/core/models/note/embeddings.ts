import type { D1Database } from "@cloudflare/workers-types";
import type Root from "../Root";
import Log from "@stnd/log";
import { getLinks } from "./links";

const noteLog = Log({ scope: "Note" }) as any;

/**
 * Whether Hyphe AI is enabled for this account (default true).
 * Any gardener (free or Pro) can turn Hyphe off completely via
 * `settings.profileDefaults['garden-hyphe'] === false`.
 */
export async function hypheEnabled(
  root: Root,
  ownerId: string | null | undefined,
): Promise<boolean> {
  if (!ownerId || !root.db) return true;
  try {
    const row: any = await root.db
      .prepare('SELECT settings FROM "user" WHERE id = ?')
      .bind(ownerId)
      .first();
    if (!row) return true;
    const settings =
      typeof row.settings === "string"
        ? JSON.parse(row.settings || "{}")
        : row.settings || {};
    const flag = settings?.profileDefaults?.["garden-hyphe"];
    if (flag === false || flag === "false") return false;
    return true;
  } catch {
    return true;
  }
}

/**
 * Paid-tier gardeners can opt in to Hyphe indexing their private notes
 * (`settings.profileDefaults['garden-hyphe-private'] === true`). Free-tier
 * accounts and opt-out gardeners always return false so private or locked
 * notes never reach the AI. Public (and unlisted) notes always can unless
 * the account turned Hyphe off completely.
 */
export async function hypheMayReadPrivate(
  root: Root,
  ownerId: string | null | undefined,
): Promise<boolean> {
  if (!ownerId || !root.db) return false;
  try {
    const row: any = await root.db
      .prepare('SELECT tier, settings FROM "user" WHERE id = ?')
      .bind(ownerId)
      .first();
    if (!row || row.tier !== "paid") return false;
    const settings =
      typeof row.settings === "string"
        ? JSON.parse(row.settings || "{}")
        : row.settings || {};
    const enabledFlag = settings?.profileDefaults?.["garden-hyphe"];
    if (enabledFlag === false || enabledFlag === "false") return false;
    const flag = settings?.profileDefaults?.["garden-hyphe-private"];
    return flag === true || flag === "true";
  } catch {
    return false;
  }
}

export async function storeEmbedding(
  root: Root,
  noteId: string,
  content: string,
): Promise<number[] | null> {
  if ((root as any)?.env?.HYPHE_DISABLED === "true") return null;
  const { ai, vectorize } = root;
  if (!ai || !vectorize) return null;
  try {
    const result = await ai.run("@cf/baai/bge-base-en-v1.5", {
      text: content.substring(0, 5000),
    });
    if (result?.data?.[0]) {
      await vectorize.upsert([
        {
          id: noteId,
          values: result.data[0],
          metadata: { updated_at: new Date().toISOString() },
        },
      ]);
      return result.data[0];
    }
  } catch (e) {
    noteLog.warn("Embedding failed", e);
  }
  return null;
}

// Remove a note's Vectorize embedding (stored under the nano_id in
// storeEmbedding). Called on destroy so a deleted note stops surfacing as a
// related note in Mycelium.
export async function deleteEmbedding(root: Root, noteId: string) {
  const { vectorize } = root;
  if (!vectorize) return;
  try {
    await vectorize.deleteByIds([noteId]);
  } catch (e) {
    noteLog.warn("Embedding delete failed", e);
  }
}

/**
 * Keep a note's vector in step with the Hyphe policy: stored for public and
 * unlisted notes, and for private ones only when the author allowed it;
 * otherwise any vector it had is removed. Returns the vector when stored.
 */
export async function syncEmbedding(
  root: Root,
  noteId: string,
  ownerId: string | null | undefined,
  visibility: string | null | undefined,
  content: string,
  locked = false,
): Promise<number[] | null> {
  // A password-protected note never reaches the AI, whoever owns it.
  if (locked) {
    await deleteEmbedding(root, noteId);
    return null;
  }
  // Account-level opt-out: no note of this author reaches the AI.
  if (ownerId && !(await hypheEnabled(root, ownerId))) {
    await deleteEmbedding(root, noteId);
    return null;
  }
  if (visibility === "private" && !(await hypheMayReadPrivate(root, ownerId))) {
    await deleteEmbedding(root, noteId);
    return null;
  }
  if (!content || !content.trim()) return null;
  return storeEmbedding(root, noteId, content);
}

/**
 * The author just switched Hyphe on or off for their entire account.
 * Off -> every vector of their notes is removed from Vectorize.
 * On  -> public/unlisted non-locked notes (and private if allowed) are reindexed.
 */
export async function reindexAccountForHyphe(
  root: Root,
  ownerId: string,
  enabled: boolean,
): Promise<void> {
  const { db, vectorize } = root;
  if (!db || !vectorize) return;
  try {
    const { results } = await db
      .prepare(
        "SELECT nano_id, visibility, content, password_hash FROM notes WHERE owner_id = ? AND composted = 0 ORDER BY updated_at DESC LIMIT 500",
      )
      .bind(ownerId)
      .all();
    const rows: any[] = results || [];
    if (!enabled) {
      for (let i = 0; i < rows.length; i += 100) {
        await vectorize.deleteByIds(rows.slice(i, i + 100).map((r) => r.nano_id));
      }
      return;
    }
    const allowPrivate = await hypheMayReadPrivate(root, ownerId);
    for (const r of rows) {
      if (r.password_hash) continue;
      if (r.visibility === "private" && !allowPrivate) continue;
      if (r.content && String(r.content).trim()) {
        await storeEmbedding(root, r.nano_id, r.content);
      }
    }
  } catch (e) {
    noteLog.warn("Account reindex for Hyphe failed", e);
  }
}

/**
 * The author just switched "Hyphe reads my private notes" on or off: bring
 * the index in line. Off -> every vector of a private note is removed. On ->
 * the private notes (newest 300) are indexed now; older ones follow when
 * they are next saved.
 */
export async function reindexPrivateForHyphe(
  root: Root,
  ownerId: string,
  allow: boolean,
): Promise<void> {
  const { db, vectorize } = root;
  if (!db || !vectorize) return;
  try {
    const { results } = await db
      .prepare(
        "SELECT nano_id, content FROM notes WHERE owner_id = ? AND visibility = 'private' AND composted = 0 ORDER BY updated_at DESC LIMIT 300",
      )
      .bind(ownerId)
      .all();
    const rows: any[] = results || [];
    if (!allow) {
      for (let i = 0; i < rows.length; i += 100) {
        await vectorize.deleteByIds(rows.slice(i, i + 100).map((r) => r.nano_id));
      }
      return;
    }
    for (const r of rows) {
      if (r.content && String(r.content).trim()) {
        await storeEmbedding(root, r.nano_id, r.content);
      }
    }
  } catch (e) {
    noteLog.warn("Private reindex for Hyphe failed", e);
  }
}

export async function storeEdges(
  db: D1Database,
  sourceId: string,
  sourceOwnerId: string | null,
  content: string,
) {
  await db
    .prepare("DELETE FROM edges WHERE source_id = ?")
    .bind(sourceId)
    .run();
  const links = getLinks(content);
  if (links.length === 0) return;

  for (const link of links) {
    try {
      let targetOwnerId: string | null = null;
      if (link.targetOwner) {
        const userRow = await db
          .prepare('SELECT id FROM "user" WHERE username = ?')
          .bind(link.targetOwner)
          .first();
        targetOwnerId = (userRow as any)?.id || null;
      } else if (!link.isAnonymous && !link.isNanoId) {
        targetOwnerId = sourceOwnerId;
      }
      await db
        .prepare(
          `
                INSERT INTO edges (source_id, target_slug, target_owner_id, created_at)
                VALUES (?, ?, ?, datetime('now'))
                ON CONFLICT (source_id, target_slug, target_owner_id) DO NOTHING
            `,
        )
        .bind(sourceId, link.targetSlug, targetOwnerId)
        .run();
    } catch (e) {}
  }
}
