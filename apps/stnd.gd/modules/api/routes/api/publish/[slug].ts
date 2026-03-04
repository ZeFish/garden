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
 * Compute a hex-encoded SHA-256 hash of an API key string.
 * Mirrors Author.hashApiKey() — keys are never stored in plaintext.
 */
async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Resolve a user from an x-api-key header value.
 * The incoming key is plaintext; we hash it before the DB lookup so that
 * only the hash is ever compared (matching what rotateApiKey() stores).
 * Returns the full user row or null.
 */
async function authenticateApiKey(db: any, apiKey: string) {
  if (!apiKey || typeof apiKey !== "string") return null;

  const keyHash = await hashApiKey(apiKey);

  const row = await db
    .prepare(
      'SELECT id, username, email, role, tier FROM "user" WHERE api_key_hash = ?',
    )
    .bind(keyHash)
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
    //    We create a lightweight user override for the API caller.
    const User = (await import("@modules/core/models/User")).default;
    root.user = new User({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tier: user.tier,
    });

    const { Note } = await import("@modules/core/models/Note");

    // 5. Check if note already exists for this user + slug
    const existing = await Note.load(root, `@${user.username}/${slug}`, {
      incrementViews: false,
      checkPermissions: false,
      applyThemeDefaults: false,
    });

    if (existing && existing.raw.owner_id === user.id) {
      // UPDATE via model — Note.update now skips view increment and theme defaults
      const updated = await Note.update(root, existing.raw.nano_id, {
        content,
        title,
      });

      if (!updated) {
        return json({ error: "Failed to update note" }, 500);
      }

      log.info(`Note updated via API: ${slug} by ${user.username}`);
      return json(
        {
          success: true,
          url: `/@${user.username}/${slug}`,
          slug,
          nano_id: updated.raw.nano_id,
        },
        200,
      );
    } else {
      // CREATE — Note.create now accepts slug so the URL parameter is used exactly
      const note = await Note.create(root, {
        title: title || slug,
        content,
        slug,
        visibility: "public",
      });

      log.info(`Note created via API: ${note.raw.slug} by ${user.username}`);
      return json(
        {
          success: true,
          url: `/@${user.username}/${note.raw.slug}`,
          slug: note.raw.slug,
          nano_id: note.raw.nano_id,
        },
        201,
      );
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

    // Impersonate user so Note model permission checks pass
    const User = (await import("@modules/core/models/User")).default;
    root.user = new User({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tier: user.tier,
    });

    const { Note } = await import("@modules/core/models/Note");

    const existing = await Note.load(root, `@${user.username}/${slug}`, {
      incrementViews: false,
      checkPermissions: false,
      applyThemeDefaults: false,
    });

    if (!existing || existing.raw.owner_id !== user.id) {
      return json({ error: "Note not found" }, 404);
    }

    await Note.destroy(root, existing.raw.nano_id);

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
