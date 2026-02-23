/**
 * Moderator Folio Actions
 */
import { defineAction } from "astro:actions";

export const actions = {
    getModeratorStats: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root) throw new Error("Service unavailable");
            const visitor = root.visitor;
            if (!visitor || visitor.raw.isAnonymous) throw new Error("Auth required");
            const role = visitor.raw.role;
            if (role !== "admin" && role !== "moderator") throw new Error("Forbidden");

            const [totalUsers, totalNotes, publicNotes, recentActivity] = await Promise.all([
                root.db.prepare("SELECT COUNT(*) as count FROM \"user\"").first(),
                root.db.prepare("SELECT COUNT(*) as count FROM notes WHERE composted = 0").first(),
                root.db.prepare("SELECT COUNT(*) as count FROM notes WHERE visibility = 'public' AND composted = 0").first(),
                root.db.prepare(`
          SELECT n.title, n.created_at, u.username, n.visibility
          FROM notes n
          LEFT JOIN \"user\" u ON n.owner_id = u.id
          WHERE n.composted = 0
          ORDER BY n.created_at DESC
          LIMIT 10
        `).all()
            ]);

            return {
                success: true,
                data: {
                    totalUsers: (totalUsers as any)?.count || 0,
                    totalNotes: (totalNotes as any)?.count || 0,
                    publicNotes: (publicNotes as any)?.count || 0,
                    recentActivity: ((recentActivity as any)?.results || []).map((note: any) => ({
                        action: `New note: "${note.title || "Untitled"}" by ${note.username || "Anonymous"} (${note.visibility})`,
                        timestamp: new Date(note.created_at).toLocaleDateString(),
                    })),
                },
            };
        },
    }),
};

export default actions;
