/**
 * Shared-password access gate for private internal web apps and pilot workspaces.
 *
 * The cookie holds an HMAC-SHA256 digest keyed by the configured password —
 * never the password itself. Rotating the environment secret immediately
 * invalidates all active sessions.
 */

export interface PasswordGateOptions {
  /** Cloudflare / runtime environment variable holding the shared password. */
  envVar: string;
  /** Cookie name used to store the HMAC token. */
  cookieName: string;
  /** Domain separation tag signed with HMAC-SHA256 (default: `${cookieName}-v1`). */
  domainTag?: string;
  /** Cookie max-age in seconds (default: 30 days). */
  maxAge?: number;
  /** Login route path (default: "/login"). */
  loginPath?: string;
  /** Logout route path (default: "/logout"). */
  logoutPath?: string;
  /** Prefix for JSON API endpoints that receive 401 instead of a redirect (default: "/api/"). */
  apiPrefix?: string;
  /** Additional exact paths served without authentication. */
  publicPaths?: string[];
  /** Additional path prefixes served without authentication. */
  publicPrefixes?: string[];
  /** Custom 401 error message for API routes. */
  unauthorizedMessage?: string;
  /** Custom 503 error message when the password env var is missing in production. */
  unconfiguredMessage?: string;
}

export interface CookieStoreLike {
  set(
    name: string,
    value: string,
    options?: {
      path?: string;
      maxAge?: number;
      httpOnly?: boolean;
      secure?: boolean;
      sameSite?: "lax" | "strict" | "none";
    },
  ): void;
  delete(name: string, options?: { path?: string }): void;
}

export interface GateMiddlewareContext {
  url: URL;
  request: Request;
}

const DEFAULT_PUBLIC_PATHS = [
  "/favicon.ico",
  "/site.webmanifest",
  "/robots.txt",
];

const DEFAULT_PUBLIC_PREFIXES = ["/assets/", "/_astro/"];
const DEFAULT_MAX_AGE = 60 * 60 * 24 * 30;

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/** Restrict post-login redirect targets to internal paths of this app. */
export function safeNext(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\")
  ) {
    return fallback;
  }
  return next;
}

async function defaultGetCloudflareEnv(): Promise<
  Record<string, unknown> | undefined
> {
  try {
    // @ts-ignore — runtime-only Cloudflare Workers virtual module
    const cf = await import("cloudflare:workers");
    return cf.env as Record<string, unknown> | undefined;
  } catch {
    return undefined;
  }
}

export function createPasswordGate(options: PasswordGateOptions) {
  const {
    envVar,
    cookieName,
    domainTag = `${cookieName}-v1`,
    maxAge = DEFAULT_MAX_AGE,
    loginPath = "/login",
    logoutPath = "/logout",
    apiPrefix = "/api/",
    publicPaths = [],
    publicPrefixes = [],
    unauthorizedMessage = "Authentication required.",
    unconfiguredMessage = `Access not configured (${envVar} missing).`,
  } = options;

  const exactPublic = new Set([
    loginPath,
    logoutPath,
    ...DEFAULT_PUBLIC_PATHS,
    ...publicPaths,
  ]);
  const prefixPublic = [...DEFAULT_PUBLIC_PREFIXES, ...publicPrefixes];

  function isPublicPath(pathname: string): boolean {
    return (
      exactPublic.has(pathname) ||
      prefixPublic.some((prefix) => pathname.startsWith(prefix))
    );
  }

  async function accessToken(password: string): Promise<string> {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(domainTag));
    return [...new Uint8Array(sig)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function hasAccess(
    cookieHeader: string | null,
    password: string,
  ): Promise<boolean> {
    if (!cookieHeader) return false;
    const match = cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${cookieName}=`));
    if (!match) return false;
    return safeEqual(
      match.slice(cookieName.length + 1),
      await accessToken(password),
    );
  }

  async function resolvePassword(
    env?: Record<string, unknown>,
  ): Promise<string | undefined> {
    const source = env ?? (await defaultGetCloudflareEnv());
    const value = source?.[envVar];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  async function setAccessCookie(
    cookies: CookieStoreLike,
    password: string,
    url: URL,
  ): Promise<void> {
    cookies.set(cookieName, await accessToken(password), {
      path: "/",
      maxAge,
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "lax",
    });
  }

  function clearAccessCookie(cookies: CookieStoreLike): void {
    cookies.delete(cookieName, { path: "/" });
  }

  function createMiddleware(runtimeOptions?: {
    isDev?: boolean;
    getEnv?: () => Promise<Record<string, unknown> | undefined>;
  }) {
    const getEnv = runtimeOptions?.getEnv ?? defaultGetCloudflareEnv;

    return async (
      context: GateMiddlewareContext,
      next: () => Promise<Response>,
    ): Promise<Response> => {
      const { pathname } = context.url;
      if (isPublicPath(pathname)) return next();

      const env = await getEnv();
      const password = await resolvePassword(env);

      if (!password) {
        const dev =
          runtimeOptions?.isDev ??
          Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
        if (dev) return next();
        return new Response(unconfiguredMessage, {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
            "Content-Type": "text/plain; charset=utf-8",
          },
        });
      }

      if (await hasAccess(context.request.headers.get("cookie"), password)) {
        return next();
      }

      if (pathname.startsWith(apiPrefix)) {
        return new Response(JSON.stringify({ error: unauthorizedMessage }), {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });
      }

      const nextParam =
        pathname === "/"
          ? ""
          : `?next=${encodeURIComponent(pathname + context.url.search)}`;
      return new Response(null, {
        status: 303,
        headers: {
          Location: `${loginPath}${nextParam}`,
          "Cache-Control": "no-store",
        },
      });
    };
  }

  return {
    envVar,
    cookieName,
    maxAge,
    isPublicPath,
    accessToken,
    hasAccess,
    resolvePassword,
    setAccessCookie,
    clearAccessCookie,
    createMiddleware,
    safeEqual,
    safeNext,
  };
}
