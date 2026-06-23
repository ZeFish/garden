/**
 * Moderator Folio Actions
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
};

export default actions;
