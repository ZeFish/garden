import config from "virtual:stnd/config";
import { withSecurityHeaders } from "@stnd/server/security";

/**
 * Every response, whichever way it was produced (page, API, redirect, error),
 * leaves with the framework's security headers. Registered with a very low
 * `order` so it wraps the whole middleware chain.
 *
 * Configured with `standard({ security: { csp: {...}, hsts, frameOptions } })`.
 */
export async function onRequest(context, next) {
  const response = await next();
  return withSecurityHeaders(response, context.url, config.security || {});
}
