import { getCorsHeaders } from "@stnd/server/cors";
import Author from "@modules/core/models/Author";
import { ownedFrontmatter } from "./owned-frontmatter";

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

    const user = await Author.resolveApiKey(root.db, apiKey);

    if (!user) {
      return json({ error: "Invalid API key" }, 401);
    }

    // 2. Parse query parameters
    const url = new URL(request.url);
    const includeContent = url.searchParams.get("includeContent") === "true";

    // 3. Fetch all non-composted notes for this user
    const { results } = await root.db
      .prepare('SELECT slug, title, content, updated_at, created_at, nano_id FROM notes WHERE owner_id = ? AND composted = 0')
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
        created_at: row.created_at || "",
        // Lets clients match a renamed local file to its online note
        // (garden-short carries the nano_id) instead of guessing by slug/title.
        nano_id: row.nano_id || "",
        // The front matter the garden owns: sync clients write it as given.
        frontmatter: ownedFrontmatter(user, { slug: row.slug || "", nano_id: row.nano_id }),
      };
      if (includeContent) {
        item.content = row.content || "";
      }
      notes.push(item);
    }

    // Deleted by the author and still waiting: lets a client tell "deleted" from
    // "never published" instead of publishing a note back that was deleted.
    if (url.searchParams.get("includeDeleted") === "true") {
      const { listDeleted } = await import("@modules/core/models/noteTombstone");
      return json({ notes, deleted: await listDeleted(root.db, user.id) }, 200);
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
