import type Root from "../Root";
import Log from "@stnd/log";
import { GARDEN_ORDER_EXPR, GARDEN_IS_LIVE_EXPR } from "../publish";

const noteLog = Log({ scope: "Note" }) as any;

export async function queryWander<T>(
  root: Root,
  hydrate: (row: any) => T,
  ownerId?: string,
): Promise<T | null> {
  try {
    const params: any[] = [];
    let query =
      `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified FROM notes n LEFT JOIN "user" u ON n.owner_id = u.id WHERE n.visibility = 'public' AND ${GARDEN_IS_LIVE_EXPR} AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))`;

    if (ownerId) {
      query += " AND n.owner_id = ?";
      params.push(ownerId);
    } else {
      query += ` AND NOT (
        EXISTS (
          SELECT 1 FROM "user" u2
          WHERE u2.id = n.owner_id
            AND u2.tier = 'paid'
            AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
        )
      )`;
    }

    query += " ORDER BY RANDOM() LIMIT 1";

    const result = await root.db
      .prepare(query)
      .bind(...params)
      .first();

    if (!result) return null;

    return hydrate(result);
  } catch (e) {
    noteLog.error("Wander failed", e);
    return null;
  }
}

export async function queryFeed<T>(
  root: Root,
  hydrate: (row: any) => T,
  options: {
    limit?: number;
    offset?: number;
    sort?: "recent" | "popular";
  } = {},
): Promise<{ notes: T[]; total: number; hasMore: boolean }> {
  const { sort = "recent", limit = 20, offset = 0 } = options;
  const garden = root.garden;

  try {
    const ownerId = garden?.owner?.raw?.id ?? null;
    const myceliumFilter = ownerId
      ? ""
      : `AND NOT (
           EXISTS (
             SELECT 1 FROM "user" u2
             WHERE u2.id = n.owner_id
               AND u2.tier = 'paid'
               AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
           )
         )`;

    const countResult = await root.db
      .prepare(
        `SELECT COUNT(*) as count
         FROM notes n
         WHERE n.visibility = 'public'
         AND ${GARDEN_IS_LIVE_EXPR}
         AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
         ${ownerId ? `AND n.owner_id = ?` : ""}
         ${myceliumFilter}`,
      )
      .bind(...(ownerId ? [ownerId] : []))
      .first();
    const total = (countResult as any)?.count || 0;

    const orderBy =
      sort === "popular"
        ? `n.views DESC, ${GARDEN_ORDER_EXPR} DESC`
        : `${GARDEN_ORDER_EXPR} DESC`;

    const sql = `
      SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE n.visibility = 'public'
      AND ${GARDEN_IS_LIVE_EXPR}
      AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
      ${ownerId ? `AND n.owner_id = ?` : ""}
      ${myceliumFilter}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;

    const binds = ownerId ? [ownerId, limit, offset] : [limit, offset];
    const result = await root.db.prepare(sql).bind(...binds).all();

    const notes = (result.results || []).map((row: any) => hydrate(row));
    const hasMore = offset + limit < total;

    return { notes, total, hasMore };
  } catch (error: any) {
    noteLog.error("Feed fetch failed", { error: error.message });
    throw new Error(`Note feed failed: ${error.message}`);
  }
}

export async function queryBrowse<T>(
  root: Root,
  hydrate: (row: any) => T,
  options: {
    ownerId?: string;
    visibility?: "public" | "private" | "unlisted" | "all";
    search?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<{ notes: T[]; total: number; hasMore: boolean }> {
  const ownerId = options.ownerId;
  const { visibility, search, limit = 20, offset = 0 } = options;

  try {
    const conditions = ["1=1"];
    const params: any[] = [];

    if (ownerId) {
      conditions.push("n.owner_id = ?");
      params.push(ownerId);
    }

    if (visibility === "all") {
      // no visibility filter — caller is responsible for ensuring access rights
    } else if (visibility) {
      conditions.push("n.visibility = ?");
      params.push(visibility);
    } else {
      conditions.push("n.visibility = 'public'");
    }

    if (visibility !== "all") {
      conditions.push(GARDEN_IS_LIVE_EXPR);
    }

    conditions.push(
      "(n.expires_at IS NULL OR n.expires_at > datetime('now'))",
    );

    if (search) {
      conditions.push("n.title LIKE ?");
      params.push(`%${search}%`);
    }

    const whereClause = conditions.join(" AND ");

    const countResult = await root.db
      .prepare(
        `SELECT COUNT(*) as count FROM notes n WHERE ${whereClause}`,
      )
      .bind(...params)
      .first();
    const total = (countResult as any)?.count || 0;

    const sql = `
      SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE ${whereClause}
      ORDER BY ${GARDEN_ORDER_EXPR} DESC
      LIMIT ? OFFSET ?
    `;

    const result = await root.db
      .prepare(sql)
      .bind(...params, limit, offset)
      .all();

    const notes = (result.results || []).map((row: any) => hydrate(row));
    const hasMore = offset + limit < total;

    return { notes, total, hasMore };
  } catch (error: any) {
    noteLog.error("Browse failed", { error: error.message });
    throw new Error(`Note browse failed: ${error.message}`);
  }
}

export async function queryDaily<T>(
  root: Root,
  hydrate: (row: any) => T,
): Promise<T | null> {
  try {
    const myceliumFilter = `AND NOT (
      EXISTS (
        SELECT 1 FROM "user" u2
        WHERE u2.id = n.owner_id
          AND u2.tier = 'paid'
          AND json_extract(u2.settings, '$.profileDefaults.mycelium') = false
      )
    )`;

    const result = await root.db
      .prepare(
        `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
         FROM notes n
         LEFT JOIN "user" u ON n.owner_id = u.id
         WHERE n.visibility = 'public'
         AND date(n.created_at) = date('now')
         AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
         ${myceliumFilter}
         ORDER BY n.views DESC
         LIMIT 1`,
      )
      .first();

    if (!result) {
      const fallback = await root.db
        .prepare(
          `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.visibility = 'public'
           AND date(n.created_at) = date('now')
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           ${myceliumFilter}
           LIMIT 1`,
        )
        .first();

      if (!fallback) return null;
      return hydrate(fallback);
    }

    return hydrate(result);
  } catch (error: any) {
    noteLog.error("Daily note fetch failed", { error: error.message });
    return null;
  }
}

export async function queryStats(root: Root): Promise<{
  totalNotes: number;
  publicNotes: number;
  totalConnections: number;
  averageConnections: number;
}> {
  try {
    const totalNotesResult = await root.db
      .prepare("SELECT COUNT(*) as count FROM notes")
      .first();

    const publicNotesResult = await root.db
      .prepare(
        `SELECT COUNT(*) as count FROM notes
         WHERE visibility = 'public'
         AND (expires_at IS NULL OR expires_at > datetime('now'))
         AND NOT (
           EXISTS (
             SELECT 1 FROM "user" u
             WHERE u.id = owner_id
               AND u.tier = 'paid'
               AND json_extract(u.settings, '$.profileDefaults.mycelium') = false
           )
         )`,
      )
      .first();

    const connectionsResult = await root.db
      .prepare("SELECT COUNT(*) as count FROM edges")
      .first();

    const totalNotes = (totalNotesResult as any)?.count || 0;
    const publicNotes = (publicNotesResult as any)?.count || 0;
    const totalConnections = (connectionsResult as any)?.count || 0;
    const averageConnections =
      totalNotes > 0 ? totalConnections / totalNotes : 0;

    return {
      totalNotes,
      publicNotes,
      totalConnections,
      averageConnections: Math.round(averageConnections * 100) / 100,
    };
  } catch (error: any) {
    noteLog.error("Stats fetch failed", { error: error.message });
    return {
      totalNotes: 0,
      publicNotes: 0,
      totalConnections: 0,
      averageConnections: 0,
    };
  }
}

export async function querySearch<T>(
  root: Root,
  hydrate: (row: any) => T,
  query: string,
  options: { limit?: number; offset?: number; ownerId?: number } = {},
): Promise<T[]> {
  const ownerId = options.ownerId;
  const limit = options.limit ?? 20;
  const offset = options.offset ?? 0;

  try {
    const ownerCondition = ownerId ? "AND owner_id = ?" : "";
    const myceliumFilter = ownerId
      ? ""
      : `AND (u.tier != 'paid' OR u.tier IS NULL OR COALESCE(json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0)`;

    const sql = `
      SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
      FROM notes n
      LEFT JOIN "user" u ON n.owner_id = u.id
      WHERE (n.title LIKE ? OR n.content LIKE ?)
      ${ownerCondition}
      ${myceliumFilter}
      AND n.visibility = 'public'
      AND ${GARDEN_IS_LIVE_EXPR}
      AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
      ORDER BY ${GARDEN_ORDER_EXPR} DESC
      LIMIT ? OFFSET ?
    `;

    const params = [
      `%${query}%`,
      `%${query}%`,
      ...(ownerId ? [ownerId] : []),
      limit,
      offset,
    ];

    const result = await root.db
      .prepare(sql)
      .bind(...params)
      .all();

    return (result.results || []).map((row: any) => hydrate(row));
  } catch (error: any) {
    noteLog.error("Search failed", { error: error.message, query });
    throw new Error(`Note search failed: ${error.message}`);
  }
}
