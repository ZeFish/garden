import { defineMiddleware } from "astro:middleware";
import Root from "./Root";
import Log from "@stnd/log";
// Server-only route patterns for domain-filtered modules — NOT
// modules-metadata, which is the client-bundled payload and strips `routes`
// on purpose (see the comment at the injectRoute() call site in loader.js).
import { modules as moduleRegistry } from "virtual:stnd/module-domains";
import { blockedModuleIds, isPathBlocked } from "@stnd/core/module-filter";
import { withSecurityHeaders } from "./securityHeaders";

const log = Log({ scope: "Middleware" });

/**
 * The canonical domain of a request, as module manifests name it.
 *
 * The commons is always "standard.garden" regardless of what the machine is
 * actually called — otherwise every `filter: { domain: "standard.garden" }`
 * would fail the moment you run `pnpm dev` on localhost, or serve the same
 * app from the short domain. A personal garden answers with its own hostname,
 * which matches nothing and therefore keeps commons-only modules away.
 */
const COMMONS_DOMAIN = "standard.garden";

function canonicalDomain(root: any): string {
  return root?.garden?.isPersonal ? root.url.hostname : COMMONS_DOMAIN;
}

/**
 * Standard Garden Root Middleware
 *
 * Two responsibilities, one file:
 * 1. ASSET SKIP — Don't waste a Root context on static files
 * 2. ROOT INIT — Every real request gets a fully hydrated Root
 *
 * Registered via the root module (index.module.js) with order: -100
 * so it runs before any other module middleware that might need root.
 */

// Dynamic CSS endpoints that look like static assets but need Root context
const DYNAMIC_CSS_ENDPOINTS = [
  "/dynamic-theme.css",
  "/personalized.css",
  "/api/users/",
];

const STATIC_ASSET_REGEX =
  /\.(png|jpg|jpeg|gif|svg|css|js|woff|woff2|ttf|ico|map|json)$/;

const handle = defineMiddleware(async (context, next) => {
  const { url } = context;

  // ──────────────────────────────────────────────
  // 1. ASSET SKIP
  // Static files don't need a database connection,
  // a user session, or a garden context.
  // ──────────────────────────────────────────────
  const isDynamicCSSEndpoint =
    url.pathname.endsWith(".css") &&
    DYNAMIC_CSS_ENDPOINTS.some((prefix) => url.pathname.startsWith(prefix));

  if (STATIC_ASSET_REGEX.test(url.pathname) && !isDynamicCSSEndpoint) {
    const response = await next();
    if (response.status !== 404) return response;

    // Asset not found — fall through to let the standard pipeline
    // handle it (likely renders a 404 page, which DOES need Root).
    log.warn("Asset not found, falling through to Root", {
      path: url.pathname,
    });
  }

  // ──────────────────────────────────────────────
  // 2. ROOT INITIALIZATION
  // "Every request creates a root."
  // Root.enter() resolves env → db → User → Garden
  // and attaches everything to context.locals.root
  // ──────────────────────────────────────────────
  try {
    const root = await Root.enter(context);
    (context.locals as any).root = root;

    log.debug("Root context created", {
      visitorId: root.user.raw.id,
      isAuthenticated: root.user.raw.isAuthenticated,
      hasAuthor: !!root.author,
      author: root.author?.raw.username || null,
    });

    // ──────────────────────────────────────────────
    // 3. MODULE DOMAIN GUARD
    // Routes are injected once at BUILD time, so a module that only belongs
    // on the commons (the editor, billing) still has a live URL on every
    // personal domain. Hiding its buttons isn't enough — the URL has to stop
    // answering. This runs after Root because it needs the resolved garden.
    // ──────────────────────────────────────────────
    const blocked = blockedModuleIds(moduleRegistry, canonicalDomain(root));
    if (blocked.size && isPathBlocked(url.pathname, moduleRegistry, blocked)) {
      log.info("Route blocked on this domain", { path: url.pathname });
      // 404, not 403: on a personal domain these routes don't exist at all,
      // and saying "forbidden" would advertise that they do somewhere.
      return new Response("Not Found", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
      });
    }
  } catch (e: any) {
    log.error(
      "Root context failed — no ghost pages on this press.",
      e.message || e,
    );
    return new Response("Service temporarily unavailable", {
      status: 503,
      headers: { "Content-Type": "text/plain", "Retry-After": "2" },
    });
  }

  return next();
});

/** Every response, whichever way it was produced, leaves with the security headers. */
export const onRequest = defineMiddleware(async (context, next) => {
  const response = await (handle as any)(context, next);
  return withSecurityHeaders(response, context.url);
});
