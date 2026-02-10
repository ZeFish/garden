import { defineMiddleware } from "astro:middleware";
import Root from "./Root";
import Log from "@stnd/log";

const log = Log({ scope: "Middleware" });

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

export const onRequest = defineMiddleware(async (context, next) => {
  const { url } = context;

  // ──────────────────────────────────────────────
  // 1. ASSET SKIP
  // Static files don't need a database connection,
  // a visitor session, or a garden context.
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
  // Root.enter() resolves env → db → Visitor → Garden
  // and attaches everything to context.locals.root
  // ──────────────────────────────────────────────
  try {
    const root = await Root.enter(context);
    (context.locals as any).root = root;

    log.debug("Root context created", {
      visitorId: root.visitor.raw.id,
      isAnonymous: root.visitor.raw.isAnonymous,
      hasAuthor: !!root.author,
      author: root.author?.raw.username || null,
    });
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
