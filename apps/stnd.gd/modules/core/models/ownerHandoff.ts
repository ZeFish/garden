/**
 * Owner handoff — lets a gardener who is logged in on the commons
 * (standard.garden) be *recognised* on their own personal domain, without
 * giving that domain a session.
 *
 * Why not just share the session: a session cookie belongs to one origin, and
 * a custom domain (francisfontaine.com) can never receive standard.garden's
 * cookie. And a real session on a personal origin would sit next to HTML and
 * CSS the author wrote — so we hand over a much smaller thing instead.
 *
 *   1. On the personal domain, the owner runs ::login → /handoff on the
 *      commons (top-level navigation, so their commons cookie is sent).
 *   2. The commons checks the visitor is logged in AND owns that exact host,
 *      then redirects back with a 60-second signed token bound to the host.
 *   3. The personal domain verifies the token and sets `stnd_owner`: a signed,
 *      HttpOnly "this browser belongs to the owner" hint, 30 days.
 *
 * The hint only decides which management commands the UI offers. It grants no
 * API access — every command it reveals navigates to the commons, which does
 * its own authentication. A forged or stale hint can show a button, never do
 * anything.
 */
import type { Root } from "./Root";

export const OWNER_COOKIE = "stnd_owner";
export const HANDOFF_TTL_S = 60;
export const OWNER_COOKIE_TTL_S = 60 * 60 * 24 * 30;

type Purpose = "handoff" | "owner";

interface Claim {
  sub: string; // owner's user id
  aud: string; // the personal host the claim is valid for
  purpose: Purpose;
  exp: number; // unix seconds
}

const enc = new TextEncoder();

const toB64u = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromB64u = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );

/**
 * Same secret the account module uses, with a context suffix so a token minted
 * here can never be replayed as (or confused with) a better-auth artifact.
 * Fails closed in production when no secret is configured.
 */
export function handoffSecret(env: any): string | null {
  const base = env?.BETTER_AUTH_SECRET || env?.JWT_SECRET;
  if (base) return `${base}:owner-handoff`;
  return import.meta.env?.DEV ? "dev-secret-key:owner-handoff" : null;
}

const hmacKey = (secret: string) =>
  crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

export async function signClaim(
  claim: Omit<Claim, "exp">,
  ttlSeconds: number,
  secret: string,
): Promise<string> {
  const payload: Claim = {
    ...claim,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = toB64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    enc.encode(body),
  );
  return `${body}.${toB64u(new Uint8Array(sig))}`;
}

/** True only if the signature, expiry, purpose, host and owner all match. */
export async function verifyClaim(
  token: string | undefined | null,
  secret: string,
  expected: { purpose: Purpose; aud: string; sub: string },
): Promise<boolean> {
  if (!token) return false;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return false;
  try {
    // crypto.subtle.verify compares in constant time.
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      fromB64u(sig),
      enc.encode(body),
    );
    if (!ok) return false;
    const claim = JSON.parse(new TextDecoder().decode(fromB64u(body))) as Claim;
    return (
      claim.purpose === expected.purpose &&
      claim.aud === expected.aud &&
      claim.sub === expected.sub &&
      typeof claim.exp === "number" &&
      claim.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

/** Is this browser carrying a valid owner hint for the garden it is visiting? */
export async function hasOwnerHint(
  root: Root,
  cookies: { get(name: string): { value: string } | undefined },
): Promise<boolean> {
  const ownerId = root?.garden?.owner?.raw?.id;
  if (!ownerId) return false; // commons, or an unresolved host: nobody to recognise
  const secret = handoffSecret(root.env);
  if (!secret) return false;
  return verifyClaim(cookies.get(OWNER_COOKIE)?.value, secret, {
    purpose: "owner",
    aud: root.url.hostname,
    sub: ownerId,
  });
}

/**
 * A `next` path is only ever a path on the same origin. Anything else
 * (absolute URLs, protocol-relative `//x`, backslash tricks) falls back to "/"
 * so the handoff can't be turned into an open redirect.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\"))
    return "/";
  if (/[\u0000-\u001f]/.test(raw)) return "/";
  return raw;
}

/** `https://host` in production; keeps scheme and port for `*.localhost` dev. */
export function originForHost(host: string, requestUrl: URL): string {
  if (import.meta.env?.DEV) {
    return `${requestUrl.protocol}//${host}${requestUrl.port ? `:${requestUrl.port}` : ""}`;
  }
  return `https://${host}`;
}
