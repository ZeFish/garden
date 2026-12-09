// @ts-nocheck
/**
 * Garden Core Actions
 */
import { isValidAppKeyLabel } from "./connectedApps";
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
      visibility: z.enum(["public", "unlisted", "private"]).optional(),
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

  claimNote: defineAction({
    accept: "json",
    input: z.object({
      nanoId: z.string().min(3).max(50),
    }),
    handler: async (input, context) => {
      const { locals } = context;
      if (!locals.root?.user || !locals.root.user.raw.isAuthenticated) {
        throw new Error("Authentication required to claim a note.");
      }

      const { db } = locals.root;
      if (!db) throw new Error("Service unavailable");

      const user = locals.root.user.raw;

      // 1. Fetch note and check if it's ephemeral / anonymous
      const noteRow = await db
        .prepare(
          "SELECT nano_id, slug, owner_id, expires_at, title FROM notes WHERE nano_id = ? AND composted = 0",
        )
        .bind(input.nanoId)
        .first();

      if (!noteRow) {
        throw new Error("Note not found or already composted.");
      }

      // 2. Transfer ownership to the current user and make permanent (expires_at = NULL)
      await db
        .prepare(
          `UPDATE notes SET
             owner_id = ?,
             expires_at = NULL,
             updated_at = datetime('now')
           WHERE nano_id = ?`,
        )
        .bind(user.id, input.nanoId)
        .run();

      log.info(`Note ${input.nanoId} claimed by user @${user.username} (${user.id})`);

      const canonicalUrl = `/@${user.username}/${noteRow.slug}`;
      return {
        success: true,
        nanoId: input.nanoId,
        slug: noteRow.slug,
        url: canonicalUrl,
      };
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

      let name: string;
      try {
        name = Author.validateUsername(input.username);
      } catch (e) {
        return { available: false, reason: (e as Error).message };
      }

      const existingRow = await root.db
        .prepare('SELECT id FROM "user" WHERE LOWER(username) = LOWER(?)')
        .bind(name)
        .first();

      return { available: !existingRow, reason: existingRow ? "taken" : "" };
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
      const result = await user.setUsername(sanitizeInput(input.username));
      // setUsername reports a taken name in its result instead of throwing:
      // passing that on is what stops the page announcing a name it never got.
      if (!result?.success) {
        return { success: false, error: result?.error || "Could not set username" };
      }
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
    // A known app, optionally with a device id: the page only ever sends those.
    input: z.object({
      label: z.string().min(1).max(60).refine(isValidAppKeyLabel, "Unknown app"),
    }),
    handler: async ({ label }, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated)
        throw new Error("Auth required");
      const user = new Author(root, root.user.raw as any);
      // Every link an app writes contains the username: no key without one.
      if (!user.raw.username)
        throw new Error("Choose a username first, then connect again.");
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
              .prepare("SELECT content_r2_key FROM notes WHERE owner_id = ? AND content_r2_key IS NOT NULL")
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
            db.prepare("DELETE FROM search_index WHERE nano_id IN (SELECT nano_id FROM notes WHERE owner_id = ?)").bind(userId),
            db.prepare("DELETE FROM edges WHERE source_id IN (SELECT nano_id FROM notes WHERE owner_id = ?) OR target_owner_id = ?").bind(userId, userId),
            db.prepare("DELETE FROM mycelial_grafts WHERE source_id IN (SELECT nano_id FROM notes WHERE owner_id = ?) OR target_owner_id = ?").bind(userId, userId),
            db.prepare("DELETE FROM attachments WHERE nano_id IN (SELECT nano_id FROM notes WHERE owner_id = ?)").bind(userId),
            db.prepare("DELETE FROM note_views WHERE nano_id IN (SELECT nano_id FROM notes WHERE owner_id = ?)").bind(userId),
            db.prepare("DELETE FROM referrers WHERE nano_id IN (SELECT nano_id FROM notes WHERE owner_id = ?)").bind(userId),
            db.prepare("DELETE FROM reports WHERE nano_id IN (SELECT nano_id FROM notes WHERE owner_id = ?) OR reporter_user_id = ?").bind(userId, userId),
            db.prepare("DELETE FROM notes WHERE owner_id = ?").bind(userId),
            db.prepare("DELETE FROM api_keys WHERE user_id = ?").bind(userId),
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
               ORDER BY bm25(search_index, 10.0, 1.0)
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
                   OR COALESCE(json_extract(u.settings, '$.profileDefaults."garden-mycelium"'), json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0
                   OR (n.owner_id = ? AND ? IS NOT NULL)
                 )
               ORDER BY bm25(search_index, 10.0, 1.0)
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

        // Fine-grained relevance ranking: exact title matches and title prefixes float to the top
        const queryLower = input.q.toLowerCase().trim();
        const queryTokens = tokens.map((t) => t.toLowerCase());

        data.sort((a: any, b: any) => {
          const titleA = (a.title || "").toLowerCase().trim();
          const titleB = (b.title || "").toLowerCase().trim();

          // 1. Exact match on title (e.g. "photography" === "photography")
          const exactA = titleA === queryLower ? 1000 : 0;
          const exactB = titleB === queryLower ? 1000 : 0;
          if (exactA !== exactB) return exactB - exactA;

          // 2. Title starts with query
          const startsA = titleA.startsWith(queryLower) ? 500 : 0;
          const startsB = titleB.startsWith(queryLower) ? 500 : 0;
          if (startsA !== startsB) return startsB - startsA;

          // 3. Title contains whole query phrase
          const containsA = titleA.includes(queryLower) ? 250 : 0;
          const containsB = titleB.includes(queryLower) ? 250 : 0;
          if (containsA !== containsB) return containsB - containsA;

          // 4. Count of matched tokens in title
          const tokenCountA = queryTokens.filter((t) => titleA.includes(t)).length;
          const tokenCountB = queryTokens.filter((t) => titleB.includes(t)).length;
          if (tokenCountA !== tokenCountB) return tokenCountB - tokenCountA;

          return 0;
        });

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

  // --- PRO SETTINGS & PROFILE DEFAULTS ---
  getProSettings: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated) {
        throw new Error("Auth required");
      }
      const AuthorModel = (await import("./Author")).default;
      const author = new AuthorModel(root, root.user.raw as any);
      const isPro = Boolean(author.raw.isPaying);
      const settings = author.getSettings();
      const profileDefaults = settings.profileDefaults || {};

      const rawMycelium =
        profileDefaults["garden-mycelium"] !== undefined
          ? profileDefaults["garden-mycelium"]
          : profileDefaults.mycelium;

      return {
        success: true,
        data: {
          isPro,
          gardenMycelium:
            rawMycelium !== undefined
              ? rawMycelium !== false && rawMycelium !== "false"
              : true,
          // Compatibility field for UI transition
          mycelium:
            rawMycelium !== undefined
              ? rawMycelium !== false && rawMycelium !== "false"
              : true,
          gardenLauncher:
            profileDefaults["garden-launcher"] !== undefined
              ? profileDefaults["garden-launcher"] !== false && profileDefaults["garden-launcher"] !== "false"
              : true,
          gardenBrand: profileDefaults["garden-brand"] ?? null,
          gardenFavicon: profileDefaults["garden-favicon"] ?? null,
          gardenHyphe:
            profileDefaults["garden-hyphe"] !== false &&
            profileDefaults["garden-hyphe"] !== "false",
          gardenHyphePrivate:
            profileDefaults["garden-hyphe-private"] === true ||
            profileDefaults["garden-hyphe-private"] === "true",
          gardenDomain: author.raw.custom_domain || null,
          customDomain: author.raw.custom_domain || null,
          customDomainVerified: !!author.raw.custom_domain_verified,
        },
      };
    },
  }),

  updateProSettings: defineAction({
    accept: "json",
    input: z.object({
      gardenMycelium: z.boolean().optional(),
      mycelium: z.boolean().optional(),
      gardenLauncher: z.boolean().optional(),
      gardenBrand: z.union([z.string(), z.boolean(), z.null()]).optional(),
      gardenFavicon: z.union([z.string(), z.null()]).optional(),
      gardenHyphe: z.boolean().optional(),
      gardenHyphePrivate: z.boolean().optional(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.user || !root.user.raw.isAuthenticated) {
        throw new Error("Auth required");
      }
      const AuthorModel = (await import("./Author")).default;
      const author = new AuthorModel(root, root.user.raw as any);

      const touchesProOnly =
        input.gardenMycelium !== undefined ||
        input.mycelium !== undefined ||
        input.gardenLauncher !== undefined ||
        input.gardenBrand !== undefined ||
        input.gardenFavicon !== undefined ||
        input.gardenHyphePrivate !== undefined;

      if (touchesProOnly && !author.raw.isPaying) {
        throw new Error("Fonctionnalité réservée aux membres Standard Pro");
      }

      const updatesForFrontmatter: Record<string, any> = {};
      const settings = author.getSettings();
      const profileDefaults = { ...(settings.profileDefaults || {}) };

      const targetMycelium =
        input.gardenMycelium !== undefined ? input.gardenMycelium : input.mycelium;

      if (targetMycelium !== undefined) {
        profileDefaults["garden-mycelium"] = targetMycelium;
        delete profileDefaults.mycelium; // Clean up old un-prefixed key
        updatesForFrontmatter["garden-mycelium"] = targetMycelium;
        updatesForFrontmatter.mycelium = null; // Clean up legacy key in root note frontmatter
      }

      if (input.gardenHyphe !== undefined) {
        profileDefaults["garden-hyphe"] = input.gardenHyphe;
        updatesForFrontmatter["garden-hyphe"] = input.gardenHyphe;
      }

      if (input.gardenHyphePrivate !== undefined) {
        profileDefaults["garden-hyphe-private"] = input.gardenHyphePrivate;
        updatesForFrontmatter["garden-hyphe-private"] = input.gardenHyphePrivate;
      }

      if (input.gardenLauncher !== undefined) {
        profileDefaults["garden-launcher"] = input.gardenLauncher;
        updatesForFrontmatter["garden-launcher"] = input.gardenLauncher;
      }

      if (input.gardenBrand !== undefined) {
        profileDefaults["garden-brand"] = input.gardenBrand;
        updatesForFrontmatter["garden-brand"] = input.gardenBrand;
      }

      if (input.gardenFavicon !== undefined) {
        profileDefaults["garden-favicon"] = input.gardenFavicon;
        updatesForFrontmatter["garden-favicon"] = input.gardenFavicon;
      }

      // 1. Update user.settings.profileDefaults in D1
      await author.setSetting("profileDefaults", profileDefaults);

      // 2. Synchronize root note frontmatter so Obsidian sync reflects it
      await syncRootNoteFrontmatter(root, author.raw.id, updatesForFrontmatter);

      // Hyphe account-level or private-note toggle: bring the index in line.
      if (input.gardenHyphe !== undefined) {
        const { Note: NoteModel } = await import("./Note");
        root.waitUntil(
          NoteModel.reindexAccountForHyphe(root, author.raw.id, input.gardenHyphe),
        );
      } else if (input.gardenHyphePrivate !== undefined) {
        const { Note: NoteModel } = await import("./Note");
        root.waitUntil(
          NoteModel.reindexPrivateForHyphe(root, author.raw.id, input.gardenHyphePrivate),
        );
      }

      return {
        success: true,
        data: {
          gardenHyphe:
            profileDefaults["garden-hyphe"] !== false &&
            profileDefaults["garden-hyphe"] !== "false",
          gardenHyphePrivate: profileDefaults["garden-hyphe-private"] === true,
          gardenMycelium: profileDefaults["garden-mycelium"],
          mycelium: profileDefaults["garden-mycelium"],
          gardenLauncher: profileDefaults["garden-launcher"],
          gardenBrand: profileDefaults["garden-brand"],
          gardenFavicon: profileDefaults["garden-favicon"],
        },
      };
    },
  }),
  // --- REPORTS ---
  // Any reader may report a public note: a capability of every note, so it
  // lives in core (core's note menu calls it). Reviewing and resolving
  // reports is the moderator module's job (getModeratorReports, resolveReport).
  reportNote: defineAction({
    accept: "json",
    input: z.object({
      noteId: z.string(),
      reason: z.string().max(500).optional(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.db) throw new Error("Service unavailable");

      // Verify note exists and is not already composted
      const note = await root.db
        .prepare("SELECT nano_id, title FROM notes WHERE nano_id = ? AND composted = 0")
        .bind(input.noteId)
        .first();

      if (!note) {
        throw new Error("Note not found or already removed");
      }

      const clientIp =
        context.request.headers.get("cf-connecting-ip") ||
        context.request.headers.get("x-forwarded-for") ||
        "unknown";
      const reporterUserId = root.user?.raw?.id || null;

      // Rate limit reporting: max 5 reports per 10 minutes per IP
      const rateLimitKey = `report:${clientIp}`;
      const now = Math.floor(Date.now() / 1000);
      const windowSeconds = 600;
      const windowStart = now - (now % windowSeconds);

      try {
        const rateRow = await root.db
          .prepare(
            `INSERT INTO rate_limits (key, window_start, count)
             VALUES (?1, ?2, 1)
             ON CONFLICT(key) DO UPDATE SET
               count = CASE WHEN window_start = ?2 THEN count + 1 ELSE 1 END,
               window_start = ?2
             RETURNING count`,
          )
          .bind(rateLimitKey, windowStart)
          .first();

        if (rateRow && rateRow.count > 5) {
          throw new Error("Too many reports submitted recently. Please try again later.");
        }
      } catch (err: any) {
        if (err.message && err.message.includes("Too many reports")) throw err;
      }

      // Record report
      await root.db
        .prepare(
          `INSERT INTO reports (nano_id, reason, reporter_ip, reporter_user_id, status, created_at)
           VALUES (?, ?, ?, ?, 'pending', datetime('now'))`,
        )
        .bind(
          input.noteId,
          input.reason ? input.reason.trim() : "Unspecified",
          clientIp,
          reporterUserId,
        )
        .run();

      return {
        success: true,
        message: "Report submitted successfully",
      };
    },
  }),
};

/**
 * Synchronize root note (profile note, slug "") frontmatter with updated properties.
 * Updates D1 DB and R2 content, ensuring Obsidian sync receives latest frontmatter values.
 */
export async function syncRootNoteFrontmatter(
  root: any,
  userId: string,
  updates: Record<string, any>,
): Promise<void> {
  if (!root?.db || !userId) return;

  try {
    if (typeof root.waitUntil !== "function") {
      root.waitUntil = (p: any) => p;
    }
    const { stringify: stringifyYaml } = await import("yaml");
    const { parseFrontmatter } = await import("@stnd/press/helpers");
    const { Note: NoteModel } = await import("./Note");

    // Ensure root.user is set to the owner so Note ownership checks pass
    if (!root.user || root.user.raw?.id !== userId) {
      const User = (await import("./User")).default;
      const userRow = await root.db
        .prepare('SELECT * FROM "user" WHERE id = ?')
        .bind(userId)
        .first();
      if (userRow) {
        root.user = new User(userRow);
      }
    }

    // 1. Locate root note (slug = "") for this user
    const rootNoteRow = await root.db
      .prepare("SELECT * FROM notes WHERE owner_id = ? AND slug = '' LIMIT 1")
      .bind(userId)
      .first();

    if (rootNoteRow) {
      const rawContent = rootNoteRow.content || "";
      const { body, frontmatter: existingFm } = parseFrontmatter(rawContent);
      const newFm = { ...(existingFm || {}) };

      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === undefined) {
          delete newFm[key];
        } else {
          newFm[key] = value;
        }
      }

      // Always guarantee permalink: "/"
      newFm.permalink = "/";

      const yamlStr = stringifyYaml(newFm).trim();
      const newContent = `---\n${yamlStr}\n---\n\n${body}`;

      // Note.update handles D1, R2, and syncProfileDefaultsCache
      await NoteModel.update(root, rootNoteRow.nano_id, {
        content: newContent,
        updated_at: new Date().toISOString(),
      });
      log.info(`Synchronized root note frontmatter for user ${userId}`, { updates });
    } else {
      // If no root note exists yet, create it
      const userRow = await root.db
        .prepare('SELECT username FROM "user" WHERE id = ?')
        .bind(userId)
        .first();

      const username = userRow?.username || "gardener";
      const initialFm: Record<string, any> = {
        title: username,
        permalink: "/",
        ...updates,
      };

      for (const key of Object.keys(initialFm)) {
        if (initialFm[key] === null || initialFm[key] === undefined) {
          delete initialFm[key];
        }
      }

      const yamlStr = stringifyYaml(initialFm).trim();
      const content = `---\n${yamlStr}\n---\n\n# ${username}\n\nBienvenue dans mon jardin.`;

      await NoteModel.create(root, {
        title: username,
        content,
        visibility: "public",
      });
      log.info(`Created root note with frontmatter for user ${userId}`, { updates });
    }
  } catch (err) {
    log.error("Failed to sync root note frontmatter:", err);
  }
}

export default actions;
