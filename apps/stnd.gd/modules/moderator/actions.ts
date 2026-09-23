/**
 * Moderator Module Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";

export const actions = {
  getModeratorStats: defineAction({
    accept: "json",
    handler: async (_, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      const role = user.raw.role;
      if (role !== "admin" && role !== "moderator")
        throw new Error("Forbidden");

      const [totalUsers, totalNotes, publicNotes, recentActivity] =
        await Promise.all([
          root.db.prepare('SELECT COUNT(*) as count FROM "user"').first(),
          root.db
            .prepare("SELECT COUNT(*) as count FROM notes WHERE composted = 0")
            .first(),
          root.db
            .prepare(
              "SELECT COUNT(*) as count FROM notes WHERE visibility = 'public' AND composted = 0",
            )
            .first(),
          root.db
            .prepare(
              `
          SELECT n.title, n.created_at, u.username, n.visibility
          FROM notes n
          LEFT JOIN "user" u ON n.owner_id = u.id
          WHERE n.composted = 0
          ORDER BY n.created_at DESC
          LIMIT 10
        `,
            )
            .all(),
        ]);

      return {
        success: true,
        data: {
          totalUsers: (totalUsers as any)?.count || 0,
          totalNotes: (totalNotes as any)?.count || 0,
          publicNotes: (publicNotes as any)?.count || 0,
          recentActivity: ((recentActivity as any)?.results || []).map(
            (note: any) => ({
              action: `New note: "${note.title || "Untitled"}" by ${note.username || "Anonymous"} (${note.visibility})`,
              timestamp: new Date(note.created_at).toLocaleDateString(),
            }),
          ),
        },
      };
    },
  }),

  getModeratorNotes: defineAction({
    accept: "json",
    input: z.object({
      search: z.string().optional(),
      limit: z.number().default(20),
      offset: z.number().default(0),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      const searchVal = input.search ? `%${input.search}%` : "%";
      const notes = await root.db
        .prepare(
          `
        SELECT n.nano_id, n.title, n.slug, n.visibility, n.created_at, n.views, u.username
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE n.composted = 0 AND (n.title LIKE ? OR u.username LIKE ?)
        ORDER BY n.created_at DESC
        LIMIT ? OFFSET ?
      `,
        )
        .bind(searchVal, searchVal, input.limit, input.offset)
        .all();

      const total = await root.db
        .prepare(
          `
        SELECT COUNT(*) as count
        FROM notes n
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE n.composted = 0 AND (n.title LIKE ? OR u.username LIKE ?)
      `,
        )
        .bind(searchVal, searchVal)
        .first();

      return {
        success: true,
        data: {
          notes: (notes as any)?.results || [],
          total: (total as any)?.count || 0,
        },
      };
    },
  }),

  getModeratorUsers: defineAction({
    accept: "json",
    input: z.object({
      search: z.string().optional(),
      limit: z.number().default(20),
      offset: z.number().default(0),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      const searchVal = input.search ? `%${input.search}%` : "%";
      const users = await root.db
        .prepare(
          `
        SELECT id, name, email, username, tier, role, banned, banReason, createdAt
        FROM "user"
        WHERE name LIKE ? OR email LIKE ? OR username LIKE ?
        ORDER BY createdAt DESC
        LIMIT ? OFFSET ?
      `,
        )
        .bind(searchVal, searchVal, searchVal, input.limit, input.offset)
        .all();

      const total = await root.db
        .prepare(
          `
        SELECT COUNT(*) as count
        FROM "user"
        WHERE name LIKE ? OR email LIKE ? OR username LIKE ?
      `,
        )
        .bind(searchVal, searchVal, searchVal)
        .first();

      return {
        success: true,
        data: {
          users: (users as any)?.results || [],
          total: (total as any)?.count || 0,
        },
      };
    },
  }),

  updateUserRole: defineAction({
    accept: "json",
    input: z.object({
      userId: z.string(),
      role: z.enum(["user", "moderator", "admin"]),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin")
        throw new Error("Only admins can manage roles");

      await root.db
        .prepare(
          `
        UPDATE "user"
        SET role = ?, updatedAt = strftime('%s', 'now') * 1000
        WHERE id = ?
      `,
        )
        .bind(input.role, input.userId)
        .run();

      return { success: true };
    },
  }),

  updateUserTier: defineAction({
    accept: "json",
    input: z.object({
      userId: z.string(),
      tier: z.enum(["anonymous", "free", "paid"]),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      await root.db
        .prepare(
          `
        UPDATE "user"
        SET tier = ?, updatedAt = strftime('%s', 'now') * 1000
        WHERE id = ?
      `,
        )
        .bind(input.tier, input.userId)
        .run();

      return { success: true };
    },
  }),

  banUser: defineAction({
    accept: "json",
    input: z.object({
      userId: z.string(),
      banned: z.boolean(),
      reason: z.string().optional(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      await root.db
        .prepare(
          `
        UPDATE "user"
        SET banned = ?, banReason = ?, updatedAt = strftime('%s', 'now') * 1000
        WHERE id = ?
      `,
        )
        .bind(input.banned ? 1 : 0, input.reason || null, input.userId)
        .run();

      return { success: true };
    },
  }),

  deleteNoteModerator: defineAction({
    accept: "json",
    input: z.object({
      noteId: z.string(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      await root.db
        .prepare(
          `
        UPDATE notes
        SET composted = 1, updated_at = datetime('now')
        WHERE nano_id = ?
      `,
        )
        .bind(input.noteId)
        .run();

      return { success: true };
    },
  }),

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

  getModeratorReports: defineAction({
    accept: "json",
    input: z.object({
      status: z.enum(["pending", "reviewed", "dismissed"]).optional(),
      limit: z.number().default(20),
      offset: z.number().default(0),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.db) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      const statusFilter = input.status || "%";
      const reports = await root.db
        .prepare(
          `
        SELECT r.id, r.nano_id, r.reason, r.reporter_ip, r.status, r.created_at,
               n.title as note_title, n.slug as note_slug, n.visibility, n.composted,
               u.username as author_username
        FROM reports r
        LEFT JOIN notes n ON r.nano_id = n.nano_id
        LEFT JOIN "user" u ON n.owner_id = u.id
        WHERE r.status LIKE ?
        ORDER BY r.created_at DESC
        LIMIT ? OFFSET ?
      `,
        )
        .bind(statusFilter, input.limit, input.offset)
        .all();

      const total = await root.db
        .prepare(
          `
        SELECT COUNT(*) as count
        FROM reports
        WHERE status LIKE ?
      `,
        )
        .bind(statusFilter)
        .first();

      return {
        success: true,
        data: {
          reports: (reports as any)?.results || [],
          total: (total as any)?.count || 0,
        },
      };
    },
  }),

  resolveReport: defineAction({
    accept: "json",
    input: z.object({
      reportId: z.number(),
      status: z.enum(["reviewed", "dismissed"]),
      compostNote: z.boolean().optional(),
    }),
    handler: async (input, context) => {
      const { root } = context.locals;
      if (!root?.db) throw new Error("Service unavailable");
      const user = root.user;
      if (!user || !user.raw.isAuthenticated) throw new Error("Auth required");
      if (user.raw.role !== "admin" && user.raw.role !== "moderator")
        throw new Error("Forbidden");

      await root.db
        .prepare("UPDATE reports SET status = ? WHERE id = ?")
        .bind(input.status, input.reportId)
        .run();

      if (input.compostNote) {
        const report = await root.db
          .prepare("SELECT nano_id FROM reports WHERE id = ?")
          .bind(input.reportId)
          .first();

        if (report && (report as any).nano_id) {
          await root.db
            .prepare("UPDATE notes SET composted = 1, updated_at = datetime('now') WHERE nano_id = ?")
            .bind((report as any).nano_id)
            .run();
        }
      }

      return { success: true };
    },
  }),
};

export default actions;
