import { initAuth } from "./auth.js";
import { env } from "cloudflare:workers";

/**
 * BetterAuth API Route Handler
 * 
 * Mounts the BetterAuth catch-all handler to /api/auth/*
 */
export const ALL = async (context) => {
    const { request } = context;

    const auth = initAuth(env);
    return auth.handler(request);
};
