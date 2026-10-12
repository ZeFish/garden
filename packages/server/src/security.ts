/**
 * Security headers for the Standard framework.
 *
 * The single owner of the response-header policy — like `cors.ts` for CORS.
 * `public/_headers` only reaches static files on Cloudflare; pages, the API and
 * every other server-rendered route need the headers added to the response,
 * which is what `withSecurityHeaders` does (the `@stnd/modules/headers` module
 * calls it from a middleware, so every app gets it).
 *
 * The framework knows what ITS modules load from elsewhere (KaTeX, Mermaid,
 * Prism, the font picker, video embeds); an app adds its own sources with
 * `security.csp.extend`.
 *
 * Deliberately NOT here:
 *  - `Cross-Origin-Resource-Policy: same-origin` — a site that serves images or
 *    fonts to other domains would be blocked.
 *  - `Cross-Origin-Opener-Policy` — it can break sign-in popups.
 *  - HSTS `preload` and `includeSubDomains` — near-irreversible; an app opts in
 *    with `security.hsts` once every subdomain has been checked.
 */

/**
 * "enforce" blocks (the default: a site is protected unless it says otherwise);
 * "report-only" logs violations without blocking, to watch a policy before
 * trusting it; "off" sends no policy.
 */
export type CspMode = "report-only" | "enforce" | "off";

/** Sources per directive, e.g. `{ "script-src": ["https://plausible.example.com"] }`. */
export type CspSources = Record<string, string[]>;

export interface SecurityOptions {
  /** `false` turns every header here off. */
  enabled?: boolean;
  csp?: {
    /** Defaults to "enforce". Use "report-only" for a site whose sources are not all known yet. */
    mode?: CspMode;
    /** Sources added to the framework's defaults, per directive. */
    extend?: CspSources;
    /** Whole directives replaced (`[]` keeps the directive with no source, `null` removes it). */
    directives?: Record<string, string[] | null>;
    /** Where browsers send violations. `false` to not collect any. */
    reportUri?: string | false;
  };
  /** Full Strict-Transport-Security value, or `false` for none. */
  hsts?: string | false;
  /** `X-Frame-Options` value, or `false` for none. */
  frameOptions?: string | false;
  /**
   * Browser features the page may use, per feature: the origins allowed, where
   * `"self"` is the site's own, `[]` nobody, and `null` leaves the feature out of
   * the header. They change the framework's defaults, which deny them all:
   * `{ camera: ["self"] }` for a page that scans QR codes.
   */
  permissionsPolicy?: Record<string, string[] | null>;
}

/** Features a page does not get unless an app asks for them. */
export const DEFAULT_PERMISSIONS: Record<string, string[]> = {
  camera: [],
  microphone: [],
  geolocation: [],
  payment: [],
  usb: [],
};

/** The `Permissions-Policy` header value: the framework's denials, then the app's changes. */
export function buildPermissionsPolicy(overrides: SecurityOptions["permissionsPolicy"] = {}): string {
  const features: Record<string, string[] | null> = { ...DEFAULT_PERMISSIONS, ...overrides };
  return Object.entries(features)
    .filter(([, origins]) => origins !== null)
    .map(([feature, origins]) => {
      // `self` is a keyword; any other origin is a quoted string in this syntax.
      const list = (origins as string[]).map((o) => (o === "self" || o === "*" ? o : `"${o}"`));
      return `${feature}=(${list.join(" ")})`;
    })
    .join(", ");
}

export const DEFAULT_REPORT_URI = "/api/csp-report";

/**
 * What the framework's own modules load from elsewhere (found with the policy in
 * report-only mode, then confirmed against the code):
 *  - cdnjs.cloudflare.com   Prism (code highlighting) and its language files
 *  - cdn.jsdelivr.net       KaTeX (math: script, stylesheet, fonts), Mermaid, p5,
 *                           confetti, the Lottie player
 *  - fonts.googleapis.com / fonts.gstatic.com   the font picker
 *  - use.typekit.net        Adobe fonts
 *  - YouTube / Vimeo        the video embeds of @stnd/press
 *  - *.cloudflareinsights.com   Cloudflare's own web analytics, which it injects
 *                           into every page of a site that has it on
 * A public CDN in `script-src` is a wide door (jsDelivr serves any npm package):
 * self-hosting these, or pinning them with integrity hashes, is the next step.
 */
export const BASE_DIRECTIVES: Record<string, string[]> = {
  "default-src": ["'self'"],
  // Inline scripts and styles are part of how pages are built (island
  // bootstrap, theme tokens); a nonce-based policy is the step after that.
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "https://cdnjs.cloudflare.com",
    "https://cdn.jsdelivr.net",
    "https://static.cloudflareinsights.com",
  ],
  "style-src": [
    "'self'",
    "'unsafe-inline'",
    "https://use.typekit.net",
    "https://p.typekit.net",
    "https://cdnjs.cloudflare.com",
    "https://cdn.jsdelivr.net",
    "https://fonts.googleapis.com",
  ],
  // Content shows images from anywhere on https.
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "media-src": ["'self'", "blob:", "https:"],
  "font-src": ["'self'", "data:", "https://use.typekit.net", "https://cdn.jsdelivr.net", "https://fonts.gstatic.com"],
  "connect-src": ["'self'", "https://cdn.jsdelivr.net", "https://cloudflareinsights.com"],
  "frame-src": ["https://www.youtube-nocookie.com", "https://player.vimeo.com"],
  "worker-src": ["'self'", "blob:"],
  "object-src": ["'self'"],
  "base-uri": ["'self'"],
  "frame-ancestors": ["'self'"],
};

/** The policy as a header value: the framework's directives, then the app's changes. */
export function buildContentSecurityPolicy(csp: SecurityOptions["csp"] = {}): string {
  const directives: Record<string, string[]> = {};
  for (const [name, sources] of Object.entries(BASE_DIRECTIVES)) directives[name] = [...sources];
  for (const [name, sources] of Object.entries(csp.extend || {})) {
    const merged = [...(directives[name] || []), ...sources];
    directives[name] = [...new Set(merged)];
  }
  for (const [name, sources] of Object.entries(csp.directives || {})) {
    if (sources === null) delete directives[name];
    else directives[name] = [...sources];
  }
  const parts = Object.entries(directives).map(([name, sources]) => [name, ...sources].join(" "));
  // What a browser blocks (or would block) is sent here and counted: that is how
  // a policy goes from "report-only" to "enforce" without guessing.
  const reportUri = csp.reportUri === undefined ? DEFAULT_REPORT_URI : csp.reportUri;
  if (reportUri) parts.push(`report-uri ${reportUri}`);
  return parts.join("; ");
}

/** The headers every response gets, unless it already set its own. */
export function securityHeaders(url: URL, contentType: string, options: SecurityOptions = {}): Record<string, string> {
  if (options.enabled === false) return {};
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": buildPermissionsPolicy(options.permissionsPolicy),
  };
  const frameOptions = options.frameOptions === undefined ? "SAMEORIGIN" : options.frameOptions;
  if (frameOptions) headers["X-Frame-Options"] = frameOptions;
  // HSTS only where there is HTTPS to insist on.
  const hsts = options.hsts === undefined ? "max-age=31536000" : options.hsts;
  if (hsts && url.protocol === "https:") headers["Strict-Transport-Security"] = hsts;
  // A policy is only worth sending with a page.
  const mode = options.csp?.mode ?? "enforce";
  if (mode !== "off" && /text\/html/i.test(contentType)) {
    headers[mode === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only"] =
      buildContentSecurityPolicy(options.csp);
  }
  return headers;
}

/** Add the headers to a response (a copy, if the original's headers are frozen). */
export function withSecurityHeaders(response: Response, url: URL, options: SecurityOptions = {}): Response {
  const wanted = securityHeaders(url, response.headers.get("content-type") || "", options);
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
