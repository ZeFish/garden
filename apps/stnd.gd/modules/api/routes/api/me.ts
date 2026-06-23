/**
 * API Endpoint: Identify current API key owner
 * GET /api/me
 *
 * Validates the x-api-key header and returns basic user info.
 * Used by external clients (Obsidian plugin) to verify a key is valid
 * and to retrieve the username for constructing canonical URLs.
 *
 * Request:
 *   Headers: { "x-api-key": "sg_..." }
 *
 * Response:
 *   200: { "username": "...", "id": "..." }
 *   401: { "error": "..." }
 */

import { getCorsHeaders } from "@stnd/server/cors";

const CORS = getCorsHeaders(undefined, {
  methods: ["GET", "OPTIONS"],
  headers: ["x-api-key", "Content-Type"],
});

async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) {
    return json({ error: "Service unavailable" }, 503);
  }

  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) {
    return json({ error: "Missing x-api-key header" }, 401);
  }

  const keyHash = await hashApiKey(apiKey);
  const row = await root.db
    .prepare('SELECT id, username, tier FROM "user" WHERE api_key_hash = ?')
    .bind(keyHash)
    .first();

  if (!row) {
    return json({ error: "Invalid API key" }, 401);
  }

  const stats = await root.db
    .prepare(
      `
      SELECT 
        COUNT(*) as notes_count,
        SUM(views) as total_views,
        MAX(updated_at) as last_sync
      FROM notes
      WHERE owner_id = ? AND composted = 0
    `,
    )
    .bind(row.id)
    .first();

  return json(
    {
      username: row.username,
      id: row.id,
      tier: row.tier,
      notesCount: (stats as any)?.notes_count || 0,
      totalViews: (stats as any)?.total_views || 0,
      lastSync: (stats as any)?.last_sync || null,
    },
    200,
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}
