/**
 * API Endpoint: Serve user's custom CSS
 * GET /api/users/:id/custom.css
 *
 * Returns custom CSS extracted from user's profile.standard.md
 * with proper caching headers (ETag, Cache-Control) for CDN/browser caching
 */

import Author from "@modules/core/models/Author";
import Log from "@stnd/log";

const log = Log({ scope: "api/users/custom.css" });

/**
 * GET handler - Serve user's custom CSS with caching support
 */
export async function GET({ params, request, locals }: any) {
  try {
    const { root } = locals;

    if (!root) {
      return new Response(
        JSON.stringify({ success: false, error: "Service unavailable" }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      );
    }

    // Get user ID from URL params
    const userId = parseInt(params.id, 10);
    if (isNaN(userId)) {
      return new Response("Invalid user ID", { status: 400 });
    }

    // Load user
    const user = await Author.findById(root, userId);
    if (!user) {
      return new Response("User not found", { status: 404 });
    }

    // Get custom CSS
    const customCss = user.getCustomCss();

    // If no CSS, return 204 No Content
    if (!customCss) {
      log.info(`No custom CSS for user ${userId}`);
      return new Response(null, { status: 204 });
    }

    const etag = user.getCustomCssETag();

    // Check If-None-Match header for conditional request
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (ifNoneMatch && etag && ifNoneMatch === `"${etag}"`) {
      log.info(`Custom CSS cache hit for user ${userId} (ETag: ${etag})`);
      return new Response(null, {
        status: 304,
        headers: {
          ETag: `"${etag}"`,
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        },
      });
    }

    // Return CSS with caching headers
    log.info(
      `Serving custom CSS for user ${userId} (${customCss.length} bytes)`,
    );

    return new Response(customCss, {
      status: 200,
      headers: {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        ETag: etag ? `"${etag}"` : "",
        // CORS headers for cross-origin requests
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "If-None-Match",
      },
    });
  } catch (error: any) {
    log.error("Failed to serve custom CSS:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to retrieve custom CSS",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * OPTIONS handler - Handle CORS preflight requests
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "If-None-Match",
      "Access-Control-Max-Age": "86400",
    },
  });
}
