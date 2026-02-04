
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
    console.log("🔒 Maintenance Middleware Check:", context.request.url);
    // 1. Check if maintenance mode is enabled via Environment Variable
    // Cloudflare uses context.locals.runtime.env usually, or import.meta.env for build time vars
    // We check both for robustness (dev vs prod)

    // const env = context.locals?.runtime?.env || import.meta.env;
    // const isMaintenance = env.MAINTENANCE_MODE === "true";

    // Mode Maintenance "ON" par défaut si ce plugin est chargé.
    const isMaintenance = true;

    // 2. Allow access to the maintenance page itself and assets
    const pathname = context.url.pathname;
    if (
        pathname === "/maintenance" ||
        pathname === "/maintenance/" ||
        pathname.startsWith("/_astro") ||
        pathname.startsWith("/assets") ||
        pathname.startsWith("/favicon")
    ) {
        return next();
    }

    // 3. Redirect if maintenance is active
    if (isMaintenance) {
        return context.redirect("/maintenance", 307); // 307 Temporary Redirect
    }

    return next();
});
