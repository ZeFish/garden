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
import { getCorsHeaders } from "@stnd/server/cors";
import { parseFrontmatter } from "@stnd/press/helpers";
import { rateLimit } from "../../../rate-limit";
import Author from "@modules/core/models/Author";
import { ownedFrontmatter } from "./owned-frontmatter";
import { slugProblem } from "@modules/core/models/note/metadata";

const log = Log({ scope: "api/publish" });

// 60/min is roomy enough for "Sync all published" on a large vault while
// still capping what a leaked key can write per minute.
const PUBLISH_RATE_LIMIT = 60;
const PUBLISH_RATE_WINDOW = 60;

/**
 * Resolve a user from an x-api-key header value — the per-app `api_keys`
 * table first, then the legacy personal key. See Author.resolveApiKey.
 */
async function authenticateApiKey(db: any, apiKey: string) {
  return Author.resolveApiKey(db, apiKey);
}

/** SHA-256 hex of a string: the same digest GET /api/publish lists as `hash`. */
async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Hash of the content stored for a note (what GET lists), or null if unknown. */
async function storedHash(db: any, nanoId: string): Promise<string | null> {
  const row = await db
    .prepare("SELECT content FROM notes WHERE nano_id = ?")
    .bind(nanoId)
    .first();
  return row && typeof row.content === "string" ? sha256Hex(row.content) : null;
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

    const limited = await rateLimit(
      root.db,
      `publish:${user.id}`,
      PUBLISH_RATE_LIMIT,
      PUBLISH_RATE_WINDOW,
    );
    if (limited) return limited;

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

    // 3. URL slug (from the client's filename) — the fallback.
    const urlSlug = slugParam(params);
    if (!urlSlug) {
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

    // Effective slug: frontmatter (permalink > slug) wins over the URL slug,
    // via the same resolver Note.create uses — so lookup and storage agree.
    // `permalink: "/"` → "" → the author's root note (@user).
    const parsedFm = parseFrontmatter(content).frontmatter || {};
    const resolvedSlug = Note.resolveFrontmatterSlug(
      parsedFm,
      urlSlug,
    ) as string;
    // `~root` is the URL spelling of the empty slug (a path segment cannot be
    // empty); never store it literally.
    const slug = resolvedSlug === "~root" ? "" : resolvedSlug;

    // 4.1 Sync Custom Domain from Root Note Frontmatter (File over App)
    // ONLY the real root note (empty slug, `permalink: /`) owns the domain.
    // A note that merely slugs to "index" (a folder's index.md) must never
    // set — or, by lacking `garden-domain`, unlink — the author's domain.
    const isRootNote = slug === "";
    if (isRootNote) {
      const AuthorModel = (await import("@modules/core/models/Author")).default;
      const author = new AuthorModel(root, user);
      const rawDomain = parsedFm["garden-domain"];

      if (rawDomain) {
        const normalized = String(rawDomain)
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/\/+$/, "");

        if (normalized && (normalized !== user.custom_domain || (user.role === "admin" && !user.custom_domain_verified))) {
          try {
            const res = await author.setCustomDomain(normalized);
            if (res.success) {
              user.custom_domain = normalized;
              if (user.role === "admin") {
                await author.verifyCustomDomain();
                user.custom_domain_verified = true;
                log.info(`Custom domain set and auto-verified for admin ${user.username}: ${normalized}`);
              } else {
                user.custom_domain_verified = false;
                log.info(`Custom domain set via root frontmatter for ${user.username}: ${normalized}`);
              }
            } else {
              log.warn(`Setting custom domain returned error: ${res.error}`);
            }
          } catch (e: any) {
            log.error("Failed to set custom domain from root frontmatter:", e);
          }
        }
      } else if (user.custom_domain) {
        // Domain was removed or empty in root note frontmatter: unlink it!
        try {
          await author.removeCustomDomain();
          log.info(`Custom domain unlinked via root frontmatter for ${user.username} (was: ${user.custom_domain})`);
          user.custom_domain = undefined;
          user.custom_domain_verified = false;
        } catch (e: any) {
          log.error("Failed to remove custom domain from root frontmatter:", e);
        }
      }
    }

    // 5. Check if note already exists for this user (by nano_id first so
    //    renaming a note in Obsidian updates its slug in-place without minting
    //    a new nano_id or losing views/backlinks, then fallback to user + slug).
    const shortMatch = String(
      body.nano_id || parsedFm["garden-short"] || "",
    ).match(/(?:stnd\.gd\/|^)([A-Za-z0-9_-]{5,16})$/);
    const candidateNanoId = shortMatch ? shortMatch[1] : null;

    // A note this author deleted, written again: it comes back (same short id,
    // or the same address when no live note holds it), and the write updates it.
    {
      const { restoreDeleted } = await import("@modules/core/models/noteTombstone");
      const restored = await restoreDeleted(root.db, user.id, {
        nanoId: candidateNanoId,
        slug: slug === "~root" ? "" : slug,
      });
      if (restored) log.info(`Deleted note restored by a new write: ${slug} (${restored}) by ${user.username}`);
    }

    let existing = null;
    if (candidateNanoId) {
      const byId = await Note.load(root, candidateNanoId, {
        incrementViews: false,
        checkPermissions: false,
        applyThemeDefaults: false,
      });
      if (byId && byId.raw.owner_id === user.id) {
        existing = byId;
      }
    }
    if (!existing) {
      existing = await Note.load(root, `@${user.username}/${slug}`, {
        incrementViews: false,
        checkPermissions: false,
        applyThemeDefaults: false,
      });
    }

    let nanoId: string;
    let statusCode: number;
    let responseSlug: string;

    // 5.0 A slug that is not a valid address is refused when it is first written
    //     or changed (a note already online under it keeps working).
    if (!existing || slug !== existing.raw.slug) {
      const problem = slugProblem(slug);
      if (problem) {
        return json(
          {
            error: `The permalink "${slug}" is not a valid address: it ${problem}.`,
            code: "invalid_permalink",
            slug,
          },
          422,
        );
      }
    }

    // 5.1 The address is taken by ANOTHER note: say so. Note.update skips a
    //     slug move onto an occupied slug and still answers 200 with the old
    //     slug, which made two local files look published at one address while
    //     one of them was online nowhere. The caller must know.
    if (existing && existing.raw.owner_id === user.id && slug !== existing.raw.slug) {
      const holder = await root.db
        .prepare("SELECT nano_id FROM notes WHERE owner_id = ? AND slug = ? AND nano_id != ?")
        .bind(user.id, slug, existing.raw.nano_id)
        .first();
      if (holder) {
        return json(
          {
            error: `The address "${slug || "/"}" already belongs to another note. Give this note its own permalink.`,
            code: "slug_taken",
            slug,
            current_slug: existing.raw.slug,
            nano_id: existing.raw.nano_id,
          },
          409,
        );
      }
    }

    // 5.2 Stale write: the client says which version of the note it last saw
    //     (`base_hash`, the hash this API returned). If the stored content is
    //     no longer that, someone else (another device, the online editor)
    //     changed it since, and overwriting would silently erase their edit.
    //     Only checked when the client sends a base and does not force.
    if (
      existing &&
      existing.raw.owner_id === user.id &&
      typeof body.base_hash === "string" &&
      body.base_hash &&
      body.force !== true
    ) {
      const current = await storedHash(root.db, existing.raw.nano_id);
      if (current && current !== body.base_hash) {
        return json(
          {
            error:
              "This note was changed online since your last sync. Nothing was overwritten. Pull the online version, or publish it manually to overwrite.",
            code: "stale",
            slug: existing.raw.slug,
            nano_id: existing.raw.nano_id,
            current_hash: current,
          },
          409,
        );
      }
    }

    if (existing && existing.raw.owner_id === user.id) {
      // UPDATE via model — Note.update now skips view increment and theme defaults
      const updated = await Note.update(root, existing.raw.nano_id, {
        content,
        title,
        slug,
        created_at: body.created_at,
        updated_at: body.updated_at,
      });

      if (!updated) {
        return json({ error: "Failed to update note" }, 500);
      }

      nanoId = updated.raw.nano_id;
      responseSlug = updated.raw.slug ?? slug;
      statusCode = 200;
      log.info(`Note updated via API: ${responseSlug} (${nanoId}) by ${user.username}`);
    } else {
      // CREATE — Note.create now accepts slug so the URL parameter is used exactly
      // Let the note's own frontmatter drive visibility (Note.create resolves
      // frontmatter.visibility, defaulting to private). Hardcoding "public" here
      // ignored the author's `visibility:` frontmatter on first publish.
      const note = await Note.create(root, {
        title: title || slug,
        content,
        slug,
        created_at: body.created_at,
        updated_at: body.updated_at,
      });

      nanoId = note.raw.nano_id;
      responseSlug = note.raw.slug;
      statusCode = 201;
      log.info(`Note created via API: ${responseSlug} by ${user.username}`);
    }

    // 6. Backfill attachment records for CDN URLs in content.
    //    Attachments uploaded before the note existed have R2 objects but no DB row.
    //    Scan the content for /cdn/{userId}/obsidian/{slug}/... URLs and insert
    //    any missing rows so Note.destroy() can clean them up later.
    try {
      await backfillAttachments(root.db, content, user.id, responseSlug, nanoId);
    } catch (err) {
      // Non-fatal — don't fail the publish over a bookkeeping error
      log.warn("Attachment backfill failed:", err);
    }

    return json(
      {
        success: true,
        url: Author.getNoteUrl(user, responseSlug, {
          isPersonal: Author.isNotePersonalToOwnDomain(user),
        }),
        slug: responseSlug,
        nano_id: nanoId,
        frontmatter: ownedFrontmatter(user, { slug: responseSlug, nano_id: nanoId }),
        // The version just stored: the client sends it back as `base_hash`.
        hash: await storedHash(root.db, nanoId),
      },
      statusCode,
    );
  } catch (error: any) {
    log.error("Publish API error:", error);
    return json({ error: error.message || "Internal server error" }, 500);
  }
}

/**
 * Backfill attachment DB rows for CDN URLs found in the note content.
 *
 * When the Obsidian plugin uploads images before the note exists, the upload
 * endpoint can't link them to a nano_id. After publish creates/updates the
 * note, we scan the content for those CDN URLs and insert any missing rows
 * so that Note.destroy() can clean up R2 objects later.
 */
async function backfillAttachments(
  db: any,
  content: string,
  userId: string,
  slug: string,
  nanoId: string,
) {
  // Match CDN URLs for this user: /cdn/{userId}/attachments/{hash}.{ext}
  const cdnPattern = new RegExp(
    `/cdn/(${escapeRegExp(userId)}/attachments/[^)\\s"']+)`,
    "g",
  );

  const r2Keys = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = cdnPattern.exec(content)) !== null) {
    r2Keys.add(match[1]);
  }

  if (r2Keys.size === 0) return;

  // Check which keys already have attachment rows (id = r2Key)
  const placeholders = [...r2Keys].map(() => "?").join(",");
  const { results: existing } = await db
    .prepare(`SELECT id FROM attachments WHERE id IN (${placeholders})`)
    .bind(...r2Keys)
    .all();

  const existingIds = new Set((existing || []).map((r: any) => r.id));

  // Insert missing rows
  for (const r2Key of r2Keys) {
    if (existingIds.has(r2Key)) continue;

    const filename = r2Key.split("/").pop() || r2Key;
    const ext = filename.split(".").pop()?.toLowerCase() || "";
    const contentType = extToMime(ext);

    await db
      .prepare(
        "INSERT INTO attachments (id, nano_id, filename, content_type, url, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(
        r2Key,
        nanoId,
        filename,
        contentType,
        `/cdn/${r2Key}`,
        new Date().toISOString(),
      )
      .run();
  }

  log.info(`Backfilled ${r2Keys.size - existingIds.size} attachment(s) for ${slug}`);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extToMime(ext: string): string {
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    avif: "image/avif",
  };
  return map[ext] || "application/octet-stream";
}

/**
 * GET handler - Fetch note metadata and content
 * GET /api/publish/:slug
 */
export async function GET({ params, request, locals }: any) {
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

    const limited = await rateLimit(
      root.db,
      `publish:${user.id}`,
      PUBLISH_RATE_LIMIT,
      PUBLISH_RATE_WINDOW,
    );
    if (limited) return limited;

    const slug = slugParam(params);
    if (!slug) {
      return json({ error: "Missing slug parameter" }, 400);
    }

    const isRoot = slug === "~root";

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

    const lookup = isRoot
      ? `@${user.username}`
      : `@${user.username}/${slug}`;
    const existing = await Note.load(root, lookup, {
      incrementViews: false,
      checkPermissions: false,
      applyThemeDefaults: false,
    });

    if (!existing || existing.raw.owner_id !== user.id) {
      return json({ error: "Note not found" }, 404);
    }

    const content = existing.raw.content || "";
    // Calculate SHA-256 hash of content
    const msgUint8 = new TextEncoder().encode(content);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const contentHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    // Fetch citations pointing to this note
    let citations: any[] = [];
    try {
      const citationsRows = await root.db
        .prepare(
          `
          SELECT 
            n.title,
            n.slug,
            u.username,
            u.custom_domain,
            u.custom_domain_verified,
            e.created_at
          FROM edges e
          JOIN notes n ON e.source_id = n.nano_id
          JOIN "user" u ON n.owner_id = u.id
          WHERE e.target_slug = ? AND (e.target_owner_id IS NULL OR e.target_owner_id = ?)
            AND n.composted = 0
          ORDER BY e.created_at DESC
          LIMIT 50
        `,
        )
        .bind(existing.raw.slug, existing.raw.owner_id)
        .all();

      citations = (citationsRows.results || []).map((row: any) => {
        const domain =
          row.custom_domain && row.custom_domain_verified
            ? `https://${row.custom_domain}`
            : `https://standard.garden/@${row.username}`;
        const path = row.slug === "~root" ? "" : row.slug;
        const url = `${domain}/${path}`;
        return {
          title: row.title || row.slug,
          slug: row.slug,
          username: row.username,
          url,
          created_at: row.created_at,
        };
      });
    } catch (err) {
      log.warn("Failed to fetch citations for note:", err);
    }

    // Fetch related notes via semantic embeddings
    let related: any[] = [];
    try {
      const relatedNotes = await existing.getRelated(5);
      related = (relatedNotes || []).map((rn: any) => {
        const raw = rn.raw || rn;
        const uname = (raw.username || "").replace(/^@/, "");
        const domain =
          raw.custom_domain && raw.custom_domain_verified
            ? `https://${raw.custom_domain}`
            : `https://standard.garden/@${uname}`;
        const path = raw.slug === "~root" ? "" : raw.slug;
        const url = `${domain}/${path}`;
        return {
          title: raw.title || raw.slug,
          slug: raw.slug,
          username: uname,
          url,
        };
      });
    } catch (err) {
      log.warn("Failed to fetch related notes for note:", err);
    }

    return json({
      success: true,
      hash: contentHash,
      updated_at: existing.raw.updated_at,
      created_at: existing.raw.created_at,
      title: existing.raw.title,
      visibility: existing.raw.visibility,
      content: content,
      views: existing.raw.views || 0,
      citations,
      related,
    }, 200);
  } catch (error: any) {
    log.error("Get API error:", error);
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

    const limited = await rateLimit(
      root.db,
      `publish:${user.id}`,
      PUBLISH_RATE_LIMIT,
      PUBLISH_RATE_WINDOW,
    );
    if (limited) return limited;

    const slug = slugParam(params);
    if (!slug) {
      return json({ error: "Missing slug parameter" }, 400);
    }

    // The root note's slug is "" — unsendable as a URL path segment. Clients
    // address it with the reserved token "~root", which maps to "@username"
    // (slug "") so the author can unpublish their profile note.
    const isRoot = slug === "~root";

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

    const lookup = isRoot
      ? `@${user.username}`
      : `@${user.username}/${slug}`;
    const existing = await Note.load(root, lookup, {
      incrementViews: false,
      checkPermissions: false,
      applyThemeDefaults: false,
    });

    if (!existing || existing.raw.owner_id !== user.id) {
      return json({ error: "Note not found" }, 404);
    }

    // Not destroyed: hidden, and kept for a grace period (see noteTombstone.ts).
    // Writing the note again brings it back; the nightly compost worker
    // destroys it once the period is over.
    const { softDelete } = await import("@modules/core/models/noteTombstone");
    await softDelete(root.db, user.id, existing.raw.nano_id);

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

/** The slug of the route. A client that still encodes the slash of a permalink ("a%2Fb") is understood too. */
function slugParam(params: any): string {
  return String(params?.slug ?? "").replace(/%2F/gi, "/");
}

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
  return getCorsHeaders(undefined, {
    methods: ["GET", "PUT", "DELETE", "OPTIONS"],
    headers: ["Content-Type", "x-api-key"],
  });
}
