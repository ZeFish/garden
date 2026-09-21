import { defineMiddleware } from "astro:middleware";
import { initAuth } from "./auth.js";
import Log from "@stnd/log";
import { env as cfEnv } from "cloudflare:workers";

const log = Log({ scope: "AccountMiddleware" });

/**
 * Standard Account Middleware
 * 
 * Intercepts requests, validates the session via BetterAuth, and injects
 * `context.locals.user` and `context.locals.session` for downstream endpoints.
 */
export const onRequest = defineMiddleware(async (context, next) => {
    let env = null;

    if (cfEnv && (cfEnv.ADE_DB || cfEnv.DB || cfEnv.Garden)) {
        env = cfEnv;
    }

    // `locals.runtime` was removed in Astro v6 — it's now a throwing getter,
    // not just undefined, so even `?.` must be wrapped in try/catch.
    if (!env) {
        try {
            if (context.locals?.runtime?.env) {
                env = context.locals.runtime.env;
            }
        } catch {
            // not present on this adapter/runtime — fall through
        }
    }
    if (!env && context.locals?.cfContext?.env) {
        env = context.locals.cfContext.env;
    }
    if (!env && context.locals?.env) {
        env = context.locals.env;
    }
    if (!env) {
        env = {};
    }

    try {
        const auth = initAuth(env);

        if (!auth) {
            throw new Error("initAuth returned null or undefined");
        }

        const isAuthed = await auth.api.getSession({
            headers: context.request.headers,
        });

        if (isAuthed) {
            context.locals.user = isAuthed.user;
            context.locals.session = isAuthed.session;
        } else {
            context.locals.user = null;
            context.locals.session = null;
        }
    } catch (err) {
        log.error("Error during session validation", err);
        context.locals.user = null;
        context.locals.session = null;
    }

    return next();
});
