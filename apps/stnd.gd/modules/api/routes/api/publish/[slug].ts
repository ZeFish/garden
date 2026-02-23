/**
 * API Endpoint: Publish / update a note from external clients
 * PUT /api/publish/:slug
 *
 * Authenticates via x-api-key header (user's API key from the dashboard).
 * Creates a new note if it doesn't exist, updates it if it does.
 *
 * Used by: Obsidian plugin, external integrations.
 *
 * Request:
 *   Headers: { "x-api-key": "sg_...", "Content-Type": "application/json" }
 *   Body:    { "content": "# My Note\n...", "title": "My Note" }
 *
 * Response:
 *   201: { "success": true, "url": "/...", "slug": "...", "nano_id": "..." }
 *   200: { "success": true, "url": "/...", "slug": "...", "nano_id": "..." }
 *   401: { "error": "..." }
 *   400: { "error": "..." }
 */

import Log from "@stnd/log";

const log = Log({ scope: "api/publish" });

/**
 * Resolve a user from an x-api-key header value.
 * Returns the full user row or null.
 */
async function authenticateApiKey(db: any, apiKey: string) {
  if (!apiKey || typeof apiKey !== "string") return null;

  const row = await db
    .prepare("SELECT id, username, email, role, tier FROM \"user\" WHERE api_key = ?")
    .bind(apiKey)
    .first();

  return row || null;
}

export async function PUT({ params, request, locals }: any) {
  try {
    const { root } = locals;
    if (!root?.db) {
      return json({ error: "Service unavailable" }, 503);
    }

    // 1. Authenticate via API key
    const apiKey = request.headers.get("x-api-key");
    if (!apiKey) {
      return json({ error: "Missing x-api-key header" }, 401);
    }

    const user = await authenticateApiKey(root.db, apiKey);
    if (!user) {
      return json({ error: "Invalid API key" }, 401);
    }

    // 2. Parse body
    let body: any;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }

    const { content, title } = body;
    if (!content || typeof content !== "string") {
      return json({ error: "Missing or invalid 'content' field" }, 400);
    }

    // 3. Slug from URL
    const slug = params.slug;
    if (!slug) {
      return json({ error: "Missing slug parameter" }, 400);
    }

    // 4. Impersonate user on Root so Note methods check ownership correctly
    //    We create a lightweight visitor override for the API caller.
    const Visitor = (await import("@modules/core/models/Visitor")).default;
    root.visitor = new Visitor({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tier: user.tier,
    });

    const { Note } = await import("@modules/core/models/Note");

    // 5. Check if note already exists for this user + slug
    const existing = await root.db
      .prepare("SELECT nano_id FROM notes WHERE slug = ? AND owner_id = ?")
      .bind(slug, user.id)
      .first();

    if (existing) {
      // UPDATE
      const updates: any = { content };
      if (title) updates.title = title;

      const note = await Note.water(root, slug, updates);
      if (!note) {
        return json({ error: "Failed to update note" }, 500);
      }

      log.info(`Note updated via API: ${slug} by ${user.username}`);
      return json({
        success: true,
        url: note.raw.url?.canonical,
        slug: note.raw.slug,
        nano_id: note.raw.nano_id,
      }, 200);
    } else {
      // CREATE
      const note = await Note.plant(root, {
        title: title || slug,
        content,
        visibility: "public",
      });

      log.info(`Note created via API: ${note.raw.slug} by ${user.username}`);
      return json({
        success: true,
        url: note.raw.url?.canonical,
        slug: note.raw.slug,
        nano_id: note.raw.nano_id,
      }, 201);
    }
  } catch (error: any) {
    log.error("Publish API error:", error);
    return json({ error: error.message || "Internal server error" }, 500);
  }
}

/**
 * DELETE handler - Unpublish a note
 * DELETE /api/publish/:slug
 */
export async function DELETE({ params, request, locals }: any) {
  try {
    const { root } = locals;
    if (!root?.db) {
      return json({ error: "Service unavailable" }, 503);
    }

    const apiKey = request.headers.get("x-api-key");
    if (!apiKey) {
      return json({ error: "Missing x-api-key header" }, 401);
    }

    const user = await authenticateApiKey(root.db, apiKey);
    if (!user) {
      return json({ error: "Invalid API key" }, 401);
    }

    const slug = params.slug;
    if (!slug) {
      return json({ error: "Missing slug parameter" }, 400);
    }

    // Find the note for this user + slug
    const existing = await root.db
      .prepare("SELECT nano_id FROM notes WHERE slug = ? AND owner_id = ?")
      .bind(slug, user.id)
      .first();

    if (!existing) {
      return json({ error: "Note not found" }, 404);
    }

    // Impersonate user so Note.uproot permission checks pass
    const Visitor = (await import("@modules/core/models/Visitor")).default;
    root.visitor = new Visitor({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tier: user.tier,
    });

    const { Note } = await import("@modules/core/models/Note");
    await Note.uproot(root, existing.nano_id);

    log.info(`Note deleted via API: ${slug} by ${user.username}`);
    return json({ success: true, slug }, 200);
  } catch (error: any) {
    log.error("Delete API error:", error);
    return json({ error: error.message || "Internal server error" }, 500);
  }
}

/**
 * OPTIONS handler - CORS preflight
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(),
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(),
    },
  });
}

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-api-key",
  };
}
