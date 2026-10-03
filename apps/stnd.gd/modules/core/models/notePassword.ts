/**
 * Password protection, server side.
 *
 * The author writes `password: secret` in the note's frontmatter (it stays in
 * their own vault, so they have nothing to remember). The service never keeps
 * that word: when the note arrives, `splitPassword` swaps the value for
 * SENTINEL in the content that is stored, exported and indexed, and keeps only
 * a salted hash. The sentinel then tells every later write what to do:
 *
 *   password: secret        → protect, hash the new word
 *   password: __protected__ → keep the hash that is already stored
 *   (no password key)       → remove the protection
 *
 * A web edit of a protected note therefore shows the sentinel, and saving it
 * unchanged leaves the password alone; typing a new word changes it.
 */

export const PASSWORD_SENTINEL = "__protected__";

const PBKDF2_ITERATIONS = 100_000; // the ceiling Cloudflare Workers allows
const enc = new TextEncoder();

const b64 = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Compare two strings without stopping at the first difference. */
export function constantTimeEqual(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function derive(plain: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(plain), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

/** `pbkdf2$<iterations>$<salt>$<hash>` — salted, so two notes with the same word differ. */
export async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(plain, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt)}$${b64(hash)}`;
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 1_000_000) return false;
  try {
    const hash = await derive(plain, unb64(parts[2]), iterations);
    return constantTimeEqual(b64(hash), parts[3]);
  } catch {
    return false;
  }
}

// ── Frontmatter ─────────────────────────────────────────────────────────────

const FRONTMATTER = /^(﻿?---[ \t]*\r?\n)([\s\S]*?)(\r?\n---[ \t]*(?:\r?\n|$))/;
const PASSWORD_LINE = /^password[ \t]*:[ \t]*(.*?)[ \t]*$/m;

function unquote(raw: string): string {
  let v = raw.trim();
  // a trailing YAML comment (` # …`) outside quotes
  if (!/^["']/.test(v)) v = v.replace(/[ \t]+#.*$/, "");
  const m = v.match(/^(["'])([\s\S]*)\1$/);
  return (m ? m[2] : v).trim();
}

export type PasswordAction =
  | { kind: "none" } // no key, nothing stored: a note that was never protected
  | { kind: "keep" } // sentinel: the stored hash stays
  | { kind: "set"; hash: string } // a new word, hashed
  | { kind: "clear" }; // the key is gone (or empty): protection removed

export interface SplitResult {
  /** The content to store, export and index: the word is never in it. */
  content: string;
  action: PasswordAction;
  /** True when the note is protected once this write is applied. */
  protected: boolean;
}

/**
 * Take the password out of a note being written.
 * `hadHash` is whether the stored note is already protected.
 */
export async function splitPassword(content: string, hadHash: boolean): Promise<SplitResult> {
  const fm = content.match(FRONTMATTER);
  const line = fm ? fm[2].match(PASSWORD_LINE) : null;
  if (!fm || !line) {
    return { content, action: hadHash ? { kind: "clear" } : { kind: "none" }, protected: false };
  }
  const value = unquote(line[1]);
  const rewrite = (replacement: string | null) => {
    const body = fm[2].replace(PASSWORD_LINE, replacement === null ? "" : `password: ${replacement}`);
    const cleaned = replacement === null ? body.replace(/\n{2,}/g, "\n").replace(/^\r?\n/, "") : body;
    return content.replace(FRONTMATTER, `${fm[1]}${cleaned}${fm[3]}`);
  };
  if (!value) {
    return { content: rewrite(null), action: hadHash ? { kind: "clear" } : { kind: "none" }, protected: false };
  }
  if (value === PASSWORD_SENTINEL) {
    // Nothing to keep if nothing was stored: the sentinel alone protects nothing.
    return hadHash
      ? { content, action: { kind: "keep" }, protected: true }
      : { content: rewrite(null), action: { kind: "none" }, protected: false };
  }
  const hash = await hashPassword(value);
  return { content: rewrite(PASSWORD_SENTINEL), action: { kind: "set", hash }, protected: true };
}

// ── Unlock cookie ───────────────────────────────────────────────────────────

export const GATE_COOKIE_PREFIX = "stnd_gate_";
export const GATE_COOKIE_TTL_SECONDS = 12 * 60 * 60;

export const gateCookieName = (noteId: string) => `${GATE_COOKIE_PREFIX}${noteId}`;

/** Same secret as the account module, with a suffix so tokens never cross over. */
export function gateSecret(env: any): string | null {
  const base = env?.BETTER_AUTH_SECRET || env?.JWT_SECRET;
  if (base) return `${base}:note-gate`;
  return import.meta.env?.DEV ? "dev-secret-key:note-gate" : null;
}

/**
 * HMAC-SHA256, base64url: no `/`, `+` or `=`, because the signature travels in
 * a URL path and a cookie, where those characters split or get rewritten.
 */
async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** `<expiry>.<signature>`: bound to one note, so it opens nothing else. */
export async function signGateToken(secret: string, noteId: string, ttlSeconds = GATE_COOKIE_TTL_SECONDS): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${await hmac(secret, `${noteId}:${exp}`)}`;
}

export async function verifyGateToken(secret: string | null, noteId: string, token: string | undefined | null): Promise<boolean> {
  if (!secret || !token) return false;
  const [expRaw, sig] = String(token).split(".");
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || !sig || exp < Math.floor(Date.now() / 1000)) return false;
  return constantTimeEqual(await hmac(secret, `${noteId}:${exp}`), sig);
}

// ── Signed asset paths ──────────────────────────────────────────────────────
//
// A file referenced by a password-protected note is served only through a
// signed path, `/cdn/_s/<expiry>.<signature>/<key>`. The signature rides in the
// PATH, not the query string, on purpose: the images go through Cloudflare's
// resizing (`/cdn-cgi/image/…/cdn/<key>`), which fetches the original from us
// without the visitor's cookies, and a path always survives that hop.

export const ASSET_PREFIX = "_s";

/** Expiry, in seconds: 12 to 18 hours from now, on a 6-hour grid so the URLs stay stable (and cacheable) within a window. */
export function assetExpiry(nowMs = Date.now()): number {
  const SIX_HOURS = 6 * 60 * 60;
  return (Math.floor(nowMs / 1000 / SIX_HOURS) + 3) * SIX_HOURS;
}

export async function signAssetPath(secret: string, key: string, nowMs = Date.now()): Promise<string> {
  const exp = assetExpiry(nowMs);
  return `/cdn/${ASSET_PREFIX}/${exp}.${await hmac(secret, `asset:${key}:${exp}`)}/${key}`;
}

/** Split `_s/<exp>.<sig>/<key>`; null when the path is not a signed one. */
export function parseSignedAssetPath(path: string): { exp: number; sig: string; key: string } | null {
  const m = path.match(new RegExp(`^${ASSET_PREFIX}/(\\d+)\\.([^/]+)/(.+)$`));
  return m ? { exp: Number(m[1]), sig: m[2], key: m[3] } : null;
}

export async function verifyAssetSignature(
  secret: string | null,
  key: string,
  exp: number,
  sig: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!secret || !sig || !Number.isFinite(exp) || exp < Math.floor(nowMs / 1000)) return false;
  return constantTimeEqual(await hmac(secret, `asset:${key}:${exp}`), sig);
}
