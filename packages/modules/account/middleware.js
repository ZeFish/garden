import { defineMiddleware } from "astro:middleware";
import { initAuth } from "./auth.js";
import Log from "@stnd/log";
import { env } from "cloudflare:workers";

const log = Log({ scope: "AccountMiddleware" });

/**
 * Standard Account Middleware
 * 
 * Intercepts requests, validates the session via BetterAuth, and injects
 * `context.locals.user` and `context.locals.session` for downstream endpoints.
 */
export const onRequest = defineMiddleware(async (context, next) => {
    const auth = initAuth(env);

    try {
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
