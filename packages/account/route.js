import { initAuth } from "./auth.js";

/**
 * BetterAuth API Route Handler
 * 
 * Mounts the BetterAuth catch-all handler to /api/auth/*
 */
export const ALL = async (context) => {
    const { request, locals } = context;

    let env = locals?.cfContext?.env ?? locals?.env ?? {};
    if (Object.keys(env).length === 0) {
        try {
            const cf = await import("cloudflare:workers");
            if (cf?.env) env = cf.env;
        } catch { } // Ignore
    }
    try {
        const auth = initAuth(env);
        return await auth.handler(request);
    } catch (e) {
        console.error("[Account Route Error]", e);
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
