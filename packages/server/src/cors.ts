/**
 * Centralized CORS for the Standard framework.
 *
 * The single owner of CORS policy — routes use these helpers instead of
 * hand-rolling `Access-Control-*` headers, so the rules stay consistent and
 * correct across every app.
 *
 * Two modes, picked by `credentials`:
 *   - credentials: false (default) — public endpoints. With no `allowedOrigins`,
 *     returns `Access-Control-Allow-Origin: *`. With an allowlist, reflects the
 *     request origin when allowed (and sets `Vary: Origin`), else omits it.
 *   - credentials: true — cookie/auth endpoints. MUST echo a specific origin
 *     (never `*` — that combo is invalid and a security hole), so it reflects
 *     only allowlisted origins and sets `Access-Control-Allow-Credentials: true`.
 */

export interface CorsOptions {
  /** Exact origins allowed (e.g. trustedOrigins). Empty = public `*` when not credentialed. */
  allowedOrigins?: string[];
  /** Allowed methods. */
  methods?: string[];
  /** Allowed request headers. */
  headers?: string[];
  /** Allow cookies/credentials. When true, only allowlisted origins are echoed. */
  credentials?: boolean;
  /** Preflight cache duration in seconds (Access-Control-Max-Age). */
  maxAge?: number;
}

const DEFAULT_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const DEFAULT_HEADERS = ["Content-Type", "Authorization", "x-api-key"];

/**
 * Build CORS headers for a request.
 * @param {Request} [request] - The incoming request (used to read Origin).
 * @param {CorsOptions} [options]
 * @returns {Record<string, string>}
 */
export function getCorsHeaders(
  request?: Request,
  options: CorsOptions = {},
): Record<string, string> {
  const {
    allowedOrigins = [],
    methods = DEFAULT_METHODS,
    headers = DEFAULT_HEADERS,
    credentials = false,
    maxAge,
  } = options;

  const origin = request?.headers?.get("origin") || null;
  const isAllowed = !!origin && allowedOrigins.includes(origin);

  const cors: Record<string, string> = {
    "Access-Control-Allow-Methods": methods.join(", "),
    "Access-Control-Allow-Headers": headers.join(", "),
  };
  if (maxAge != null) cors["Access-Control-Max-Age"] = String(maxAge);

  if (credentials) {
    // Credentialed requests must echo a specific origin — never `*`.
    // A disallowed origin gets no Allow-Origin header → the browser blocks it.
    if (isAllowed) {
      cors["Access-Control-Allow-Origin"] = origin!;
      cors["Access-Control-Allow-Credentials"] = "true";
      cors["Vary"] = "Origin";
    }
  } else if (allowedOrigins.length) {
    // Public but allowlisted: reflect when allowed, else omit.
    if (isAllowed) {
      cors["Access-Control-Allow-Origin"] = origin!;
      cors["Vary"] = "Origin";
    }
  } else {
    // Public, no allowlist → `*` (safe without credentials).
    cors["Access-Control-Allow-Origin"] = "*";
  }

  return cors;
}

/**
 * Build a 204 preflight response with the matching CORS headers.
 */
export function handleCorsPreflight(
  request?: Request,
  options: CorsOptions = {},
): Response {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request, options),
  });
}

/**
 * Whether the request's Origin is in the allowlist.
 */
export function isOriginAllowed(
  request?: Request,
  allowedOrigins: string[] = [],
): boolean {
  const origin = request?.headers?.get("origin");
  return !!origin && allowedOrigins.includes(origin);
}

export default { getCorsHeaders, handleCorsPreflight, isOriginAllowed };
