import { defineMiddleware, sequence } from "astro:middleware";
import Root from "@plugins/models/Root";
import Log from "@stnd/log";
import { onRequest as pluginRequest } from "virtual:standard/middleware";

const log = Log({ scope: "Middleware" });

/**
 * 1. ASSET MIDDLEWARE
 * Optimizes performance by skipping Root initialization for static files.
 */
const assetMiddleware = defineMiddleware(async (context, next) => {
  const { url } = context;

  // Whitelist: These .css files behave like dynamic endpoints and NEED Root context
  const DYNAMIC_CSS_ENDPOINTS = [
    "/dynamic-theme.css",
    "/personalized.css",
    "/api/users/", // Matches /api/users/*/custom.css
  ];

  const isDynamicCSSEndpoint =
    url.pathname.endsWith(".css") &&
    DYNAMIC_CSS_ENDPOINTS.some((prefix) => url.pathname.startsWith(prefix));

  const STATIC_ASSET_REGEX = /\.(png|jpg|jpeg|gif|svg|css|js|woff|woff2|ttf|ico|map|json)$/;

  if (STATIC_ASSET_REGEX.test(url.pathname) && !isDynamicCSSEndpoint) {
    const response = await next();
    if (response.status !== 404) return response;

    // Fallthrough: Asset not found, let the standard pipeline handle it (likely a 404 page)
    log.warn("Asset not found", { path: url.pathname });
  }

  return next();
});

/**
 * 2. ROOT MIDDLEWARE
 * Instantiates the complete Root context for the request.
 * "Every request creates a root."
 */
const rootMiddleware = defineMiddleware(async (context, next) => {
  try {
    const root = await Root.enter(context);
    context.locals.root = root;

    log.debug("Root context created", {
      visitorId: root.visitor.raw.id,
      isAnonymous: root.visitor.raw.isAnonymous,
      hasAuthor: !!root.author,
      author: root.author?.raw.username || null,
    });
  } catch (e) {
    log.error("Failed to create root context:", e.message || e);
  }

  return next();
});


// EXPORT CONSOLIDATED PIPELINE
export const onRequest = sequence(
  assetMiddleware,
  rootMiddleware,
  pluginRequest,
);
