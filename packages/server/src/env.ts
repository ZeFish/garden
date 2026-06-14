/**
 * Environment detection for the Standard framework
 *
 * Three environments:
 *   "development" — local dev server (astro dev / wrangler dev)
 *   "preview"     — Cloudflare Pages preview deployment (*.pages.dev)
 *   "production"  — production deployment
 *
 * Usage in Astro components:
 *   import { isNonProduction } from "@stnd/server/env";
 *   const show = isNonProduction({ url: Astro.url });
 *
 * Usage in server code with Cloudflare env bindings:
 *   import { isDev } from "@stnd/server/env";
 *   if (isDev({ env })) { ... }
 */

/**
 * Detect the current environment.
 *
 * Resolution order:
 * 1. env.ENVIRONMENT wrangler binding (most authoritative at runtime)
 * 2. import.meta.env.DEV (local dev where wrangler doesn't set ENVIRONMENT)
 * 3. URL hostname .pages.dev (preview fallback)
 * 4. Default: "production"
 *
 * @param {object} [context] - Runtime context
 * @param {object} [context.env] - Cloudflare env bindings (with ENVIRONMENT key)
 * @param {URL|string} [context.url] - Request URL for hostname detection
 * @returns {"development"|"preview"|"production"}
 */
export function detectEnv({
  env,
  url,
}: { env?: any; url?: URL | string } = {}) {
  if (env?.ENVIRONMENT) {
    const val = env.ENVIRONMENT.toLowerCase();
    if (val === "preview") return "preview";
    if (val === "production") return "production";
    if (val === "development") return "development";
  }

  try {
    if (import.meta.env.DEV) return "development";
  } catch {}

  if (url) {
    const hostname =
      typeof url === "string" ? new URL(url).hostname : url.hostname;
    if (hostname.includes(".pages.dev")) return "preview";
  }

  return "production";
}

/**
 * Check if the current environment is local development.
 * @param {object} [context] - See detectEnv
 * @returns {boolean}
 */
export function isDev(context?: { env?: any; url?: URL | string }) {
  return detectEnv(context) === "development";
}

/**
 * Check if the current environment is a Cloudflare Pages preview deployment.
 * @param {object} [context] - See detectEnv
 * @returns {boolean}
 */
export function isPreview(context?: { env?: any; url?: URL | string }) {
  return detectEnv(context) === "preview";
}

/**
 * Check if the current environment is production.
 * @param {object} [context] - See detectEnv
 * @returns {boolean}
 */
export function isProduction(context?: { env?: any; url?: URL | string }) {
  return detectEnv(context) === "production";
}

/**
 * Check if the environment is non-production (development OR preview).
 * Useful for feature flags and gating content not yet ready for production.
 * @param {object} [context] - See detectEnv
 * @returns {boolean}
 */
export function isNonProduction(context?: { env?: any; url?: URL | string }) {
  return detectEnv(context) !== "production";
}
