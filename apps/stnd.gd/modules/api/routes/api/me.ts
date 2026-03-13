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
    .prepare('SELECT id, username FROM "user" WHERE api_key_hash = ?')
    .bind(keyHash)
    .first();

  if (!row) {
    return json({ error: "Invalid API key" }, 401);
  }

  return json({ username: row.username, id: row.id }, 200);
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "x-api-key, Content-Type",
    },
  });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
