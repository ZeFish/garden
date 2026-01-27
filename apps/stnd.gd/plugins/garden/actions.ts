// @ts-nocheck
/**
 * Garden Plugin Actions
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import Log from "@stnd/log";

import type { Note } from "./Note.js";
import Author from "./Author.js";
import Visitor, { ANONYMOUS_CONSTANTS } from "./Visitor.js";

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
    // --- AUTH ---
    requestAuthChallenge: defineAction({
        accept: "json",
        input: z.object({ email: z.string().email() }),
        handler: async (input, context) => {
            const { email } = input;
            const { locals } = context;
            const root = locals.root;
            if (!root || !root.db) throw new Error("Service unavailable");
            try {
                await Visitor.requestAuthChallenge(root, email);
                return { success: true, message: "Code sent successfully" };
            } catch (error: any) {
                log.error("Request auth challenge failed:", error);
                throw error;
            }
        },
    }),

    verifyAuthCode: defineAction({
        accept: "json",
        input: z.object({
            email: z.string().email(),
            code: z.string().length(6),
        }),
        handler: async (input, context) => {
            const { email, code } = input;
            const { locals, cookies } = context;
            const root = locals.root;
            if (!root || !root.db) throw new Error("Service unavailable");
            try {
                const { user, token } = await Visitor.verifyAuthCode(root, email, code);
                cookies.set("std_session", token, {
                    httpOnly: true,
                    secure: true,
                    sameSite: "lax",
                    maxAge: 30 * 24 * 60 * 60,
                    path: "/",
                });
                return { success: true, user, token };
            } catch (error) {
                log.error("Verify auth code failed:", error);
                throw error;
            }
        },
    }),

    logout: defineAction({
        accept: "json",
        handler: async (input, context) => {
            context.cookies.delete("std_session", { path: "/" });
            return { success: true };
        },
    }),

    // --- NOTES ---
    createNote: defineAction({
        accept: "json",
        input: z.object({
            title: z.string().optional(),
            content: z.string(),
            visibility: z.enum(["public", "private"]).default("public"),
            lang: z.string().default("en"),
        }),
        handler: async (input, context) => {
            const { locals } = context;
            if (!locals.root?.visitor)
                throw new Error("Visitor required");
            try {
                const { Note: NoteModel } = await import("./Note.js");
                const title = input.title ? sanitizeInput(input.title) : undefined;
                const content = NoteModel.validateContent ? NoteModel.validateContent(sanitizeInput(input.content)) : sanitizeInput(input.content);
                const note = await NoteModel.plant(locals.root, { ...input, title, content });
                return {
                    success: true,
                    url: note.raw.url?.canonical,
                    noteId: note.raw.nano_id,
                    slug: note.raw.slug,
                    note: note.raw,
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
            slug: z.string(),
            title: z.string().optional(),
            content: z.string().optional(),
            visibility: z.enum(["public", "private"]).optional(),
        }),
        handler: async (input, context) => {
            const { locals } = context;
            if (!locals.root?.visitor || locals.root.visitor.raw.isAnonymous)
                throw new Error("Authentication required");
            try {
                const { Note: NoteModel } = await import("./Note.js");
                const updates = {};
                if (input.title !== undefined) updates.title = sanitizeInput(input.title);
                if (input.content !== undefined) updates.content = sanitizeInput(input.content);
                if (input.visibility !== undefined) updates.visibility = input.visibility;
                const note = await NoteModel.water(locals.root, input.slug, updates);
                return { success: true, note: note?.raw };
            } catch (error) {
                log.error("Update note failed:", error);
                throw error;
            }
        },
    }),

    deleteNote: defineAction({
        accept: "json",
        input: z.object({ slug: z.string() }),
        handler: async (input, context) => {
            const { locals } = context;
            if (!locals.root?.visitor || locals.root.visitor.raw.isAnonymous)
                throw new Error("Authentication required");
            const { Note: NoteModel } = await import("./Note.js");
            await NoteModel.uproot(locals.root, input.slug);
            return { success: true };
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
            const { Note: NoteModel } = await import("./Note.js");
            const note = await NoteModel.load(root, input.slug);
            if (!note) return null;
            const [html, backlinks, related, vitality] = await Promise.all([
                input.includeHtml ? note.getHtml() : null,
                input.includeBacklinks ? note.getBacklinks() : null,
                input.includeRelated ? note.getRelated() : null,
                input.includeVitality ? note.getVitality() : null,
            ]);
            const canEdit = root.visitor.canEdit(note).allowed;
            return note.serialize({ html, backlinks, related, vitality, canEdit });
        },
    }),

    // --- GARDENER ---
    setGardenername: defineAction({
        accept: "json",
        input: z.object({ username: z.string().min(3).max(30) }),
        handler: async (input, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const user = new Author(root, root.visitor.raw as any);
            await user.setUsername(sanitizeInput(input.username));
            return { success: true, user: user.raw };
        },
    }),

    rotateApiKey: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const { root } = context.locals;
            if (!root?.visitor || root.visitor.raw.isAnonymous) throw new Error("Auth required");
            const user = new Author(root, root.visitor.raw as any);
            const newApiKey = await user.rotateApiKey();
            return { success: true, apiKey: newApiKey };
        },
    }),

    getCurrentGardener: defineAction({
        accept: "json",
        handler: async (_, context) => {
            const visitor = context.locals.root?.visitor;
            return !visitor?.raw.isAnonymous ? {
                id: visitor.raw.id, email: visitor.raw.email, username: visitor.raw.username
            } : null;
        },
    }),

    // --- MYCELIUM ---
    getMycelium: defineAction({
        accept: "json",
        input: z.object({
            limit: z.number().min(1).max(100).default(20),
            offset: z.number().min(0).default(0),
            sort: z.enum(["recent", "popular", "pinned"]).default("recent"),
        }),
        handler: async (input, context) => {
            const { root } = context.locals;
            const { notes, total, hasMore } = await root.garden.getPublicNotes(input);
            return { success: true, notes: notes.map(n => n.raw), pagination: { ...input, total, hasMore } };
        },
    }),

    searchNotes: defineAction({
        accept: "json",
        input: z.object({ q: z.string().min(1), limit: z.number().default(20) }),
        handler: async (input, context) => {
            const { root } = context.locals;
            const results = await root.db.prepare(
                "SELECT n.nano_id, n.slug, n.owner_id, n.title, n.excerpt, u.username FROM search_index si JOIN notes n ON si.nano_id = n.nano_id LEFT JOIN users u ON n.owner_id = u.id WHERE search_index MATCH ? AND n.visibility = 'public' LIMIT ?"
            ).bind(input.q, input.limit).all();
            return { success: true, data: results.results || [] };
        },
    }),

    // --- PREFERENCES ---
    getPreferences: defineAction({
        accept: "json",
        handler: async (_, context) => {
            return { success: true, data: context.locals.root?.visitor?.raw?.preferences || {} };
        },
    }),

    updatePreferences: defineAction({
        accept: "json",
        input: z.object({
            theme: z.string().max(100).optional(),
            colorMode: z.enum(["light", "dark", "auto"]).optional(),
            uiLanguage: z.enum(["en", "fr", "de", "it", "es"]).optional(),
        }),
        handler: async (input, context) => {
            const visitor = context.locals.root?.visitor;
            if (!visitor) throw new Error("Service unavailable");
            const updates = {};
            if (input.theme !== undefined) updates.theme = sanitizeInput(input.theme);
            if (input.colorMode !== undefined) updates.colorMode = input.colorMode;
            if (input.uiLanguage !== undefined) updates.uiLanguage = input.uiLanguage;
            await visitor.updatePreferences(updates);
            return { success: true, data: updates };
        },
    }),
};

export default actions;
