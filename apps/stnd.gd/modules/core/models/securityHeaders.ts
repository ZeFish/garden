/**
 * Security headers for every response of the app.
 *
 * `public/_headers` only reaches static files on Cloudflare; pages, the API and
 * the other server-rendered routes need them added here.
 *
 * Deliberately NOT here:
 *  - `Cross-Origin-Resource-Policy: same-origin` — personal domains show images
 *    and fonts served by standard.garden (`/cdn/…`), which it would block.
 *  - `Cross-Origin-Opener-Policy` — it can break sign-in popups.
 *  - HSTS `preload` and `includeSubDomains` — near-irreversible; add them only
 *    once every subdomain has been checked.
 */

/** "report-only" shows violations in the console without blocking anything; "enforce" blocks. */
export const CSP_MODE: "report-only" | "enforce" = "report-only";

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Inline scripts and styles are part of how pages are built (island
  // bootstrap, theme tokens); a nonce-based policy is the next step.
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://use.typekit.net https://p.typekit.net",
  // Notes show images from anywhere on https.
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data: https://use.typekit.net",
  // Personal domains call the commons (sign-in hand-off, publishing).
  "connect-src 'self' https://standard.garden https://*.standard.garden https://cloudflareinsights.com",
  // The video embeds a note can contain (see @stnd/press syntax).
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
  "worker-src 'self' blob:",
  "object-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join("; ");

/** The headers every response gets, unless it already set its own. */
export function securityHeaders(url: URL, contentType: string): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "X-Frame-Options": "SAMEORIGIN",
  };
  // HSTS only where there is HTTPS to insist on.
  if (url.protocol === "https:") headers["Strict-Transport-Security"] = "max-age=31536000";
  // A policy is only worth sending with a page.
  if (/text\/html/i.test(contentType)) {
    headers[CSP_MODE === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only"] =
      CONTENT_SECURITY_POLICY;
  }
  return headers;
}

/** Add the headers to a response (a copy, if the original's headers are frozen). */
export function withSecurityHeaders(response: Response, url: URL): Response {
  const wanted = securityHeaders(url, response.headers.get("content-type") || "");
  const missing = Object.entries(wanted).filter(([name]) => !response.headers.has(name));
  if (!missing.length) return response;
  try {
    for (const [name, value] of missing) response.headers.set(name, value);
    return response;
  } catch {
    // A response that came from fetch() has immutable headers: rebuild it.
    const headers = new Headers(response.headers);
    for (const [name, value] of missing) headers.set(name, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
}
