// @ts-nocheck
/**
 * Garden Core Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import Log from "@stnd/log";

import type { Note } from "./Note";
import Author from "./Author";
import User, { ANONYMOUS_CONSTANTS } from "./User";
import { assertRateLimit } from "./RateLimit";

const log = Log({ scope: "garden-actions" });

/**
 * Sanitize user input to prevent injection attacks
 */
function sanitizeInput(input: string) {
  if (typeof input !== "string") return input;
  return input
    .replace(/\x00/g, "")
    .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, "")
    .trim();
}

export const actions = {
  // Auth is handled entirely by @stnd/account now. You can safely rely on its
  // generated endpoints (/api/auth/sign-in/email-otp, etc) instead.

  // --- NOTES ---
  createNote: defineAction({
    accept: "json",
    input: z.object({
      title: z.string().max(500).optional(),
      content: z.string().max(2_000_000),
      visibility: z.enum(["public", "unlisted", "private"]).default("private"),
      lang: z.string().max(10).default("en"),
    }),
    handler: async (input, context) => {
      const { locals, request } = context;
      if (!locals.root?.user) throw new Error("User required");

      // Rate limit note creation (30 per minute)
      const userId = locals.root.user.raw?.id || "anonymous";
      const clientIp = request?.headers?.get("cf-connecting-ip") || "unknown";
      if (locals.root.db) {
        await assertRateLimit(
          locals.root.db,
          `note-create:${userId}:${clientIp}`,
          30,
          60,
          "Too many note creations. Please wait a moment before trying again.",
        );
      }

      try {
        const { Note: NoteModel } = await import("./Note");
        const title = input.title ? sanitizeInput(input.title) : undefined;
        const content = NoteModel.validateContent
          ? NoteModel.validateContent(sanitizeInput(input.content))
          : sanitizeInput(input.content);
        const note = await NoteModel.create(locals.root, {
          ...input,
          title,
          content,
        });
        return {
          success: true,
          url: note.raw.url?.canonical,
          noteId: note.raw.nano_id,
          slug: note.raw.slug,
          note: note.raw,
          isAuthenticated: locals.root.user.raw.isAuthenticated,
        };
      } catch (error) {
        log.error("Create note failed:", error);
        throw error;
      }
    },
  }),

  updateNote: defineAction({
    accept: "json",
    input: z.object({
      slug: z.string().max(200),
      title: z.string().max(500).optional(),
      content: z.string().max(2_000_000).optional(),
      visibility: z.enum(["public", "unlisted", "private"]).optional(),
    }),
    handler: async (input, context) => {
      const { locals } = context;
      if (!locals.root?.user || !locals.root.user.raw.isAuthenticated)
        throw new Error("Authentication required");
      try {
        const { Note: NoteModel } = await import("./Note");
        const updates = {};
        if (input.title !== undefined)
          updates.title = sanitizeInput(input.title);
        if (input.content !== undefined)
          updates.content = sanitizeInput(input.content);
        if (input.visibility !== undefined)
          updates.visibility = input.visibility;
        const note = await NoteModel.update(locals.root, input.slug, updates);
        return { success: true, note: note?.raw };
      } catch (error) {
        log.error("Update note failed:", error);
        throw error;
      }
    },
  }),

  deleteNote: defineAction({
    accept: "json",
    input: z.object({ slug: z.string().max(200) }),
    handler: async (input, context) => {
      const { locals } = context;
      if (!locals.root?.user || !locals.root.user.raw.isAuthenticated)
        throw new Error("Authentication required");
      const { Note: NoteModel } = await import("./Note");
      await NoteModel.destroy(locals.root, input.slug);
      return { success: true };
    },
  }),

  listMyNotes: defineAction({
    accept: "json",
    input: z.object({
      search: z.string().optional(),
      visibility: z
        .enum(["public", "private", "unlisted", "all"])
        .default("all"),
      limit: z.number().min(1).max(100).default(20),
      offset: z.number().min(0).default(0),
    }),
    handler: async (input, context) => {
      const { locals } = context;
      if (!locals.root?.user || !locals.root.user.raw.isAuthenticated)
        throw new Error("Authentication required");
      try {
        const { Note: NoteModel } = await import("./Note");
        // ownerId is always the caller's own id — never taken from input.
        const ownerId = locals.root.user.raw.id;
        const { notes, total, hasMore } = await NoteModel.browse(
          locals.root,
          {
            ownerId,
            visibility: input.visibility,
            search: input.search ? sanitizeInput(input.search) : undefined,
            limit: input.limit,
            offset: input.offset,
          },
        );
        return {
          success: true,
          notes: notes.map((n) => n.raw),
          total,
          hasMore,
        };
      } catch (error) {
        log.error("List my notes failed:", error);
        throw error;
      }
    },
  }),

  getNote: defineAction({
    accept: "json",
    input: z.object({
      slug: z.string(),
      includeHtml: z.boolean().optional(),
      includeBacklinks: z.boolean().optional(),
      includeRelated: z.boolean().optional(),
      includeVitality: z.boolean().optional(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const { Note: NoteModel } = await import("./Note");
      const note = await NoteModel.load(root, input.slug);
      if (!note) return null;
      const [html, backlinks, related, vitality] = await Promise.all([
        input.includeHtml ? note.getHtml() : null,
        input.includeBacklinks ? note.getBacklinks() : null,
        input.includeRelated ? note.getRelated() : null,
        input.includeVitality ? note.getVitality() : null,
      ]);
      const canEdit = root.user.canEdit(note).allowed;
      return note.serialize({ html, backlinks, related, vitality, canEdit });
    },
  }),

  // --- GARDENER ---
  // Vérifier la disponibilité d'un nom d'utilisateur
  checkUsername: defineAction({
    accept: "json",
    input: z.object({ username: z.string().min(3).max(30) }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.db) throw new Error("Database service unavailable");

      const existingRow = await root.db
        .prepare('SELECT id FROM "user" WHERE LOWER(username) = LOWER(?)')
        .bind(input.username.toLowerCase())
        .first();

      return { available: !existingRow };
    },
  }),

  setGardenername: defineAction({
    accept: "json",
    input: z.object({ username: z.string().min(3).max(30) }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const user = new Author(root, root.user.raw as any);
      await user.setUsername(sanitizeInput(input.username));
      return { success: true, user: user.raw };
    },
  }),

  rotateApiKey: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const user = new Author(root, root.user.raw as any);
      const newApiKey = await user.rotateApiKey();
      return { success: true, apiKey: newApiKey };
    },
  }),

  // Per-app connect flow (`/connect/[app]`) — a labeled key independent of
  // the personal one `rotateApiKey` manages, so connecting a new app (Reveal)
  // can never invalidate an existing integration (the Obsidian plugin).
  createAppKey: defineAction({
    accept: "json",
    input: z.object({ label: z.string().min(1).max(40) }),
    handler: async ({ label }, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const user = new Author(root, root.user.raw as any);
      const apiKey = await user.createAppKey(label);
      return {
        success: true,
        apiKey,
        username: user.raw.username,
        tier: user.raw.tier,
      };
    },
  }),

  getCurrentGardener: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const user = context.locals.root?.user;
      return user?.raw.isAuthenticated
        ? {
            id: user.raw.id,
            email: user.raw.email,
            username: user.raw.username,
          }
        : null;
    },
  }),

  deleteAccount: defineAction({
    accept: "json",
    input: z.object({
      confirmation: z.string(),
    }),
    handler: async (input, context) => {
      const { locals, cookies } = context;
      if (!locals.root?.user || !locals.root.user.raw.isAuthenticated) {
        throw new Error("Authentication required");
      }

      const confirmationUpper = input.confirmation?.trim().toUpperCase();
      if (confirmationUpper !== "DELETE" && confirmationUpper !== "SUPPRIMER") {
        throw new Error("Invalid confirmation. Please type SUPPRIMER or DELETE to confirm.");
      }

      const userId = locals.root.user.raw.id;
      const { db, bucket } = locals.root;

      // 1. Purge all R2 files for this user
      if (bucket) {
        try {
          // 1.1 User attachment files (prefix: `${userId}/`)
          let cursor = undefined;
          do {
            const list = await bucket.list({ prefix: `${userId}/`, cursor, limit: 1000 });
            for (const obj of list.objects || []) {
              await bucket.delete(obj.key);
            }
            cursor = list.truncated ? list.cursor : undefined;
          } while (cursor);

          // 1.2 Note content files in R2
          if (db) {
            const { results: userNotes } = await db
              .prepare("SELECT content_r2_key FROM notes WHERE user_id = ? AND content_r2_key IS NOT NULL")
              .bind(userId)
              .all();
            for (const note of userNotes || []) {
              if (note.content_r2_key) {
                await bucket.delete(note.content_r2_key);
              }
            }
          }
        } catch (err) {
          log.error("deleteAccount: R2 deletion error:", err);
        }
      }

      // 2. Cascade D1 database deletions
      if (db) {
        try {
          await db.batch([
            db.prepare("DELETE FROM search_index WHERE nano_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId),
            db.prepare("DELETE FROM edges WHERE source_id IN (SELECT nano_id FROM notes WHERE user_id = ?) OR target_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId, userId),
            db.prepare("DELETE FROM attachments WHERE nano_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId),
            db.prepare("DELETE FROM note_views WHERE nano_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId),
            db.prepare("DELETE FROM referrers WHERE nano_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId),
            db.prepare("DELETE FROM reports WHERE note_id IN (SELECT nano_id FROM notes WHERE user_id = ?)").bind(userId),
            db.prepare("DELETE FROM notes WHERE user_id = ?").bind(userId),
            db.prepare("DELETE FROM session WHERE userId = ?").bind(userId),
            db.prepare("DELETE FROM account WHERE userId = ?").bind(userId),
            db.prepare("DELETE FROM passkey WHERE userId = ?").bind(userId),
            db.prepare('DELETE FROM "user" WHERE id = ?').bind(userId),
          ]);
        } catch (err) {
          log.error("deleteAccount: D1 deletion error:", err);
          throw new Error("Failed to delete account data from database.");
        }
      }

      // 3. Clear auth session cookie if available
      if (cookies) {
        try {
          cookies.delete("better-auth.session_token", { path: "/" });
        } catch (_) {}
      }

      log.info(`deleteAccount: User ${userId} successfully deleted and purged.`);
      return { success: true };
    },
  }),

  searchNotes: defineAction({
    accept: "json",
    input: z.object({ q: z.string().min(1), limit: z.number().default(20) }),
    handler: async (input, context) => {
      const { root } = context.locals;
      const garden = root.garden;
      const isPayingPersonal = garden?.isPersonal && garden?.owner?.raw?.isPaying;
      const gardenOwnerId = garden?.owner?.raw?.id || garden?.owner?.id;
      const currentUserId = root.user?.raw?.isAuthenticated ? root.user.raw.id : null;

      // Sanitize query for SQLite FTS5: strip punctuation and build prefix query
      const cleanQuery = sanitizeInput(input.q)
        .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
        .trim();
      const tokens = cleanQuery.split(/\s+/).filter(Boolean);
      if (tokens.length === 0) {
        return { success: true, data: [] };
      }
      const ftsQuery = tokens.map((t) => `"${t}"*`).join(" ");

      try {
        let results;
        if (isPayingPersonal && gardenOwnerId) {
          results = await root.db
            .prepare(
              `SELECT n.nano_id, n.slug, n.owner_id, n.title, n.excerpt, u.username, u.custom_domain, u.custom_domain_verified
               FROM search_index si
               JOIN notes n ON si.nano_id = n.nano_id
               LEFT JOIN "user" u ON n.owner_id = u.id
               WHERE search_index MATCH ?
                 AND (n.visibility = 'public' OR (n.owner_id = ? AND ? IS NOT NULL))
                 AND n.owner_id = ?
               LIMIT ?`,
            )
            .bind(ftsQuery, currentUserId, currentUserId, gardenOwnerId, input.limit)
            .all();
        } else {
          results = await root.db
            .prepare(
              `SELECT n.nano_id, n.slug, n.owner_id, n.title, n.excerpt, u.username, u.custom_domain, u.custom_domain_verified
               FROM search_index si
               JOIN notes n ON si.nano_id = n.nano_id
               LEFT JOIN "user" u ON n.owner_id = u.id
               WHERE search_index MATCH ?
                 AND (n.visibility = 'public' OR (n.owner_id = ? AND ? IS NOT NULL))
                 AND (
                   u.tier != 'paid'
                   OR u.tier IS NULL
                   OR COALESCE(json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0
                   OR (n.owner_id = ? AND ? IS NOT NULL)
                 )
               LIMIT ?`,
            )
            .bind(ftsQuery, currentUserId, currentUserId, currentUserId, currentUserId, input.limit)
            .all();
        }

        // Each result is canonical to its OWN author's domain — search spans
        // many different authors, so it must not assume the current garden's
        // origin (or a bare relative slug, which was missing "/@username").
        const data = (results.results || []).map((row: any) => ({
          ...row,
          url: Author.getNoteUrl(row, row.slug, {
            isPersonal: Author.isNotePersonalToOwnDomain(row),
          }),
        }));
        return { success: true, data };
      } catch (err: any) {
        log.error("Search failed in DB query:", err);
        return { success: false, data: [], error: err.message };
      }
    },
  }),

  // --- PREFERENCES ---
  getPreferences: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      const env = root?.env || {};
      const kv = env.GARDEN_KV || env.KV;

      if (!kv) {
        log.warn(
          "GARDEN_KV not available in getPreferences, falling back to User",
        );
        return { preferences: root?.user?.raw?.preferences || {} };
      }

      const user = root?.user;
      if (!user || !user.raw.isAuthenticated) {
        // Anonymous: preferences are device-only (localStorage/cookies), nothing in KV.
        return { preferences: user?.raw?.preferences || {} };
      }

      const key = `prefs:${user.raw.id}`;
      try {
        const stored = await kv.get(key);
        if (!stored) return { preferences: user.raw.preferences || {} };
        const parsed = JSON.parse(stored);
        return { preferences: parsed || {} };
      } catch (e) {
        log.warn("Failed to read preferences from KV", e);
        return { preferences: user.raw.preferences || {} };
      }
    },
  }),

  updatePreferences: defineAction({
    accept: "json",
    input: z
      .object({
        theme: z.string().optional(),
        colorMode: z.string().optional(),
        uiLanguage: z.string().optional(),
      })
      .passthrough(),
    handler: async (input, context) => {
      const { root } = context.locals;
      const env = root?.env || {};
      const kv = env.GARDEN_KV || env.KV;

      const user = root?.user;
      if (!user) throw new Error("Service unavailable");

      // 1. Update User (D1 + Cookies fallback)
      await user.updatePreferences(input);

      // 2. Sync to KV (if available and not anonymous)
      if (kv && user.raw.isAuthenticated) {
        const key = `prefs:${user.raw.id}`;
        try {
          const currentRaw = await kv.get(key);
          let current: Record<string, any> = {};
          if (currentRaw) {
            try {
              current = JSON.parse(currentRaw) || {};
            } catch {
              current = {};
            }
          }

          const next = { ...current, ...input };
          await kv.put(key, JSON.stringify(next));
        } catch (e) {
          log.warn("Failed to write preferences to KV", e);
          // We don't fail the whole action if KV sync fails,
          // since updatePreferences (D1/Cookies) already succeeded.
        }
      }

      return { success: true };
    },
  }),

  getUserQuota: defineAction({
    accept: "json",
    handler: async (_input, context) => {
      const { locals } = context;
      const user = locals.root?.user?.raw;
      if (!user?.id) throw new Error("Unauthorized");
      const db = locals.root.db;
      const { getUserStorageUsage } = await import("./StorageQuota");
      const stats = await getUserStorageUsage(db, user.id, user.tier || "free");
      return stats;
    },
  }),
};

export default actions;
