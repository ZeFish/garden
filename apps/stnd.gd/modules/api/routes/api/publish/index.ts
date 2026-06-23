import { getCorsHeaders } from "@stnd/server/cors";

async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(str: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET({ request, locals }: any) {
  try {
    const { root } = locals;
    if (!root?.db) {
      return json({ error: "Service unavailable" }, 503);
    }

    // 1. Authenticate
    const apiKey = request.headers.get("x-api-key");
    if (!apiKey) {
      return json({ error: "Missing x-api-key header" }, 401);
    }

    const keyHash = await hashApiKey(apiKey);
    const user = await root.db
      .prepare('SELECT id, username FROM "user" WHERE api_key_hash = ?')
      .bind(keyHash)
      .first();

    if (!user) {
      return json({ error: "Invalid API key" }, 401);
    }

    // 2. Parse query parameters
    const url = new URL(request.url);
    const includeContent = url.searchParams.get("includeContent") === "true";

    // 3. Fetch all non-composted notes for this user
    const { results } = await root.db
      .prepare('SELECT slug, title, content, updated_at FROM notes WHERE owner_id = ? AND composted = 0')
      .bind(user.id)
      .all();

    const notes = [];
    for (const row of results || []) {
      const contentHash = await sha256(row.content || "");
      const item: any = {
        slug: row.slug || "",
        title: row.title || "",
        hash: contentHash,
        updated_at: row.updated_at || "",
      };
      if (includeContent) {
        item.content = row.content || "";
      }
      notes.push(item);
    }

    return json({ notes }, 200);
  } catch (error: any) {
    return json({ error: error.message || "Internal server error" }, 500);
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(),
  });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

function corsHeaders(): Record<string, string> {
  return getCorsHeaders(undefined, {
    methods: ["GET", "OPTIONS"],
    headers: ["x-api-key", "Content-Type"],
  });
}
