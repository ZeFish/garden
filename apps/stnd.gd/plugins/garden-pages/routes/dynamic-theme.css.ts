/**
 * Dynamic CSS Endpoint - Server-Side CSS Generation
 * GET /dynamic-theme.css
 * 
 * This endpoint demonstrates how to generate CSS dynamically using:
 * 1. Server-side data from D1 (user preferences)
 * 2. Environment variables (brand colors, feature flags)
 * 3. Cloudflare KV/D1 (theme configurations)
 * 4. Request context (user agent, cookies, headers)
 * 
 * The CSS is generated on the Cloudflare Edge for each request,
 * allowing personalization without client-side JavaScript.
 * 
 * Philosophy: "Every request creates a world" - Root Architecture
 * 
 * @see AGENTS.md - "CSS in SSR the dream" pattern
 */

import type { APIRoute } from "astro";
import Log from "@stnd/log";

const log = Log({ scope: "dynamic-theme.css" });

/**
 * GET handler - Generate CSS dynamically from server-side data
 */
export const GET: APIRoute = async ({ locals, request }) => {
  try {
    const { root } = locals;

    // SAFETY: Return minimal CSS if Garden isn't available
    if (!root?.garden) {
      log.warn("Garden context not available, returning fallback CSS");
      return new Response(
        `:root { --dynamic-status: "unavailable"; }`,
        {
          status: 200,
          headers: {
            "Content-Type": "text/css; charset=utf-8",
            "Cache-Control": "public, max-age=300", // 5 minutes
          },
        },
      );
    }

    // =========================================================================
    // 1. ACCESS SERVER-SIDE DATA
    // =========================================================================

    const visitor = root.garden.visitor.raw;
    const isAnonymous = visitor.isAnonymous;
    const preferences = visitor.preferences || {};

    // Environment variables (safe - never exposed to client)
    // These come from Cloudflare bindings (configured in wrangler.toml or dashboard).
    // Optional env vars:
    // - BRAND_COLOR: hex color used as the garden "signal" color. If unset, we fall back
    //   to the current default "#e6005c".
    // - ENABLE_EXPERIMENTAL_FEATURES: feature flag ("true"/"false") toggling experimental
    //   CSS behavior. If unset or not "true", experimental branches remain disabled.
    const env = root.garden.services.env;
    const BRAND_COLOR = env.BRAND_COLOR || "#e6005c"; // Default to magenta
    const ENABLE_EXPERIMENTAL_FEATURES = env.ENABLE_EXPERIMENTAL_FEATURES === "true";

    // Theme from user preferences (set via ::theme-<name> command)
    const userTheme = preferences.theme || "default";
    const colorMode = preferences.colorMode || "auto";

    log.info("Generating dynamic CSS", {
      userId: visitor.id,
      isAnonymous,
      theme: userTheme,
      colorMode,
    });

    // =========================================================================
    // 2. GENERATE CSS BASED ON SERVER DATA
    // =========================================================================

    // Example: Generate custom properties based on user preferences
    let themeVariables = "";

    if (userTheme === "forest") {
      themeVariables = `
        --dynamic-primary: oklch(0.45 0.15 140);
        --dynamic-accent: oklch(0.65 0.18 145);
        --dynamic-surface: oklch(0.95 0.02 110);
      `;
    } else if (userTheme === "technical") {
      themeVariables = `
        --dynamic-primary: oklch(0.35 0.05 240);
        --dynamic-accent: oklch(0.55 0.15 200);
        --dynamic-surface: oklch(0.98 0.01 220);
      `;
    } else {
      // Default based on brand color
      themeVariables = `
        --dynamic-primary: ${BRAND_COLOR};
        --dynamic-accent: color-mix(in oklch, ${BRAND_COLOR} 80%, black);
        --dynamic-surface: color-mix(in oklch, ${BRAND_COLOR} 5%, white);
      `;
    }

    // Example: Conditional features based on environment
    const experimentalStyles = ENABLE_EXPERIMENTAL_FEATURES
      ? `
      /* Experimental: Advanced animations */
      .experimental-feature {
        animation: pulse 2s ease-in-out infinite;
      }
      
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
      }
    `
      : "";

    // Example: User-specific customization
    const userCustomStyles = isAnonymous
      ? `
      /* Anonymous user - minimal styles */
      .user-badge {
        display: none;
      }
    `
      : `
      /* Authenticated user - full features */
      .user-badge {
        display: inline-flex;
        background: var(--dynamic-accent);
        padding: 0.25em 0.5em;
        border-radius: 0.25em;
      }
    `;

    // =========================================================================
    // 3. CONSTRUCT FINAL CSS
    // =========================================================================

    const css = `
/* ============================================================================
 * DYNAMIC THEME CSS
 * Generated server-side on Cloudflare Edge
 * User: ${isAnonymous ? "anonymous" : visitor.username || visitor.id}
 * Theme: ${userTheme}
 * Color Mode: ${colorMode}
 * Generated: ${new Date().toISOString()}
 * ============================================================================ */

:root {
  /* Brand colors from environment variables */
  --dynamic-brand: ${BRAND_COLOR};
  
  /* Theme-specific variables */
  ${themeVariables}
  
  /* User context */
  --dynamic-user-tier: "${visitor.tier || 'anonymous'}";
  --dynamic-theme-name: "${userTheme}";
  
  /* Feature flags */
  --dynamic-experimental: ${ENABLE_EXPERIMENTAL_FEATURES ? '"enabled"' : '"disabled"'};
}

/* Color mode specific adjustments */
@media (prefers-color-scheme: dark) {
  :root:not([data-color-mode="light"]) {
    --dynamic-surface: color-mix(in oklch, var(--dynamic-primary) 5%, black);
  }
}

[data-color-mode="dark"] {
  --dynamic-surface: color-mix(in oklch, var(--dynamic-primary) 5%, black);
}

${experimentalStyles}

${userCustomStyles}

/* Example: Dynamic utility classes */
.dynamic-primary-bg {
  background-color: var(--dynamic-primary);
}

.dynamic-accent-text {
  color: var(--dynamic-accent);
}

.dynamic-surface-bg {
  background-color: var(--dynamic-surface);
}
`.trim();

    // =========================================================================
    // 4. RETURN WITH CACHING STRATEGY
    // =========================================================================

    // Generate ETag for cache validation
    const etag = generateETag(css);

    // Check If-None-Match header for conditional request
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (ifNoneMatch && etag && ifNoneMatch === `"${etag}"`) {
      log.info("Cache hit - returning 304 Not Modified", { etag });
      return new Response(null, {
        status: 304,
        headers: {
          ETag: `"${etag}"`,
          "Cache-Control": isAnonymous
            ? "public, max-age=3600" // Anonymous: cache on CDN for 1 hour
            : "private, max-age=3600", // Authenticated: cache in browser only
        },
      });
    }

    log.info("Serving dynamic CSS", {
      size: css.length,
      etag,
      cacheStrategy: isAnonymous ? "public" : "private",
    });

    return new Response(css, {
      status: 200,
      headers: {
        "Content-Type": "text/css; charset=utf-8",

        // CACHING STRATEGY:
        // - Anonymous: Public cache (CDN + browser) - same for all anonymous users
        // - Authenticated: Private cache (browser only) - user-specific
        "Cache-Control": isAnonymous
          ? "public, max-age=3600, stale-while-revalidate=86400"
          : "private, max-age=1800, stale-while-revalidate=3600",

        // ETag for efficient cache validation
        ETag: `"${etag}"`,

        // CORS headers (if needed for cross-origin requests)
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "If-None-Match",

        // Vary header to ensure different cache entries for different preferences
        Vary: "Cookie",
      },
    });
  } catch (error: any) {
    log.error("Failed to generate dynamic CSS:", error);

    // Return minimal CSS on error to avoid breaking the page
    return new Response(
      `:root { --dynamic-status: "error"; }`,
      {
        status: 200, // Return 200 to avoid breaking page load
        headers: {
          "Content-Type": "text/css; charset=utf-8",
          "Cache-Control": "no-store, max-age=0", // Don't cache errors
        },
      },
    );
  }
};

/**
 * OPTIONS handler - Handle CORS preflight requests
 */
export const OPTIONS: APIRoute = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "If-None-Match",
      "Access-Control-Max-Age": "86400", // 24 hours
    },
  });
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate ETag for cache validation
 * Uses simple hash of content for now
 */
function generateETag(content: string): string {
  // Simple hash function for ETag generation
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}
