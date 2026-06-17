/**
 * API Endpoint: Upload an attachment (image) for publishing
 * POST /api/publish/attachment
 *
 * Authenticates via x-api-key header.
 * Accepts multipart form data with a single file + optional note slug.
 * Stores the file in R2 and returns the public CDN URL.
 *
 * Used by: Obsidian plugin (before publishing a note, to upload embedded images).
 *
 * Request:
 *   Headers: { "x-api-key": "sg_..." }
 *   Body (multipart): { file: <binary>, slug: "my-note" }
 *
 * Response:
 *   200: { "url": "/cdn/...", "filename": "..." }
 *   401: { "error": "..." }
 *   400: { "error": "..." }
 */

import Log from "@stnd/log";
import { getCorsHeaders } from "@stnd/server/cors";
import { rateLimit } from "../../../rate-limit";

const log = Log({ scope: "api/publish/attachment" });

// Platform standard (mirrors Obsidian Sync's per-file cap): 200 MB max.
const MAX_ATTACHMENT_BYTES = 200 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "image/avif",
];

async function hashApiKey(key: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST({ request, locals }: any) {
  try {
    const { root } = locals;
    if (!root?.db || !root?.bucket) {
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

    const limited = await rateLimit(root.db, `attach:${user.id}`, 30, 60);
    if (limited) return limited;

    // 2. Parse multipart form
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return json({ error: "Expected multipart form data" }, 400);
    }

    const file = formData.get("file") as File | null;
    const slug = (formData.get("slug") as string | null) || "attachments";

    if (!file || !(file instanceof File)) {
      return json({ error: "Missing 'file' field" }, 400);
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return json({ error: `Unsupported file type: ${file.type}` }, 400);
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      return json(
        {
          error: `File too large (${Math.round(file.size / 1024 / 1024)}MB). Max is ${MAX_ATTACHMENT_BYTES / 1024 / 1024}MB.`,
        },
        413,
      );
    }

    // 3. Upload to R2
    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const contentHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    const r2Key = `${user.id}/obsidian/${slug}/${contentHash}.${ext}`;
    const cdnUrl = `/cdn/${r2Key}`;

    const existing = await root.bucket.head(r2Key);
    if (!existing) {
      await root.bucket.put(r2Key, arrayBuffer, {
        httpMetadata: { contentType: file.type },
      });
    }

    // 4. Try to record this attachment in the attachments table when possible.
    // We can't know the note's nano_id yet (the note may not exist), so we
    // optimistically look up a note owned by this user with the given slug.
    try {
      const noteRow = await root.db
        .prepare(
          "SELECT nano_id FROM notes WHERE owner_id = ? AND slug = ? LIMIT 1",
        )
        .bind(user.id, slug)
        .first();

      if (noteRow && noteRow.nano_id) {
        await root.db
          .prepare(
            "INSERT OR IGNORE INTO attachments (id, nano_id, filename, content_type, size, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(
            r2Key,
            noteRow.nano_id,
            `${contentHash}.${ext}`,
            file.type,
            file.size,
            cdnUrl,
            new Date().toISOString(),
          )
          .run();
      }
    } catch (err) {
      // Failing to record the attachment in the DB should not break upload.
      log.warn("Failed to record attachment metadata:", err);
    }

    log.info(`Attachment uploaded/reused: ${cdnUrl} by ${user.username}`);

    return json({ url: cdnUrl, filename: `${contentHash}.${ext}` }, 200);
  } catch (error: any) {
    log.error("Attachment upload error:", error);
    return json({ error: error.message || "Internal server error" }, 500);
  }
}

export async function GET({ request, locals }: any) {
  try {
    const { root } = locals;
    if (!root?.db || !root?.bucket) {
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
    const hash = url.searchParams.get("hash");
    const ext = url.searchParams.get("ext") || "bin";
    const slug = url.searchParams.get("slug") || "attachments";

    if (!hash) {
      return json({ error: "Missing 'hash' query parameter" }, 400);
    }

    const r2Key = `${user.id}/obsidian/${slug}/${hash}.${ext}`;
    const existing = await root.bucket.head(r2Key);
    const cdnUrl = `/cdn/${r2Key}`;

    if (existing) {
      return json({ exists: true, url: cdnUrl, filename: `${hash}.${ext}` }, 200);
    }

    return json({ exists: false }, 200);
  } catch (error: any) {
    log.error("Attachment check error:", error);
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
    methods: ["POST", "GET", "OPTIONS"],
    headers: ["x-api-key", "Content-Type"],
  });
}
