/**
 * POST /gate/unlock  { noteId, password }
 *
 * Checks a visitor's password against the note's salted hash, on the server.
 * On success it sets a signed cookie that opens THIS note only, for twelve
 * hours; the page then reloads and the server renders the note.
 */
import { Note } from "@modules/core/models/Note";
import { checkRateLimit } from "@modules/core/models/RateLimit";
import {
  GATE_COOKIE_TTL_SECONDS,
  gateCookieName,
  gateSecret,
  signGateToken,
} from "@modules/core/models/notePassword";

export const prerender = false;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

export async function POST({ request, locals }: any) {
  const root = locals?.root;
  if (!root?.db) return json({ ok: false, error: "Service unavailable" }, 503);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request" }, 400);
  }
  const noteId = typeof body?.noteId === "string" ? body.noteId.slice(0, 64) : "";
  const password = typeof body?.password === "string" ? body.password.slice(0, 256) : "";
  if (!noteId || !password) return json({ ok: false, error: "Invalid request" }, 400);

  // Guessing is slow on purpose: 8 tries per 5 minutes, per visitor and per note.
  const ip = request.headers.get("cf-connecting-ip") || "anonymous";
  const limit = await checkRateLimit(root.db, `gate:${ip}:${noteId}`, 8, 300);
  if (!limit.allowed) {
    return json({ ok: false, error: "Too many attempts" }, 429, {
      "Retry-After": String(limit.retryAfterSeconds || 300),
    });
  }

  const note = await Note.load(root, noteId, { incrementViews: false, applyThemeDefaults: false });
  // The same answer whether the note is missing, public, or the word is wrong.
  if (!note || !note.isPasswordProtected || !(await note.checkPassword(password))) {
    return json({ ok: false, error: "Wrong password" }, 401);
  }

  const secret = gateSecret(root.env);
  if (!secret) return json({ ok: false, error: "Service unavailable" }, 503);
  const nanoId = String(note.raw.nano_id);
  const token = await signGateToken(secret, nanoId);
  const cookie = `${gateCookieName(nanoId)}=${encodeURIComponent(token)}; Path=/; Max-Age=${GATE_COOKIE_TTL_SECONDS}; HttpOnly; Secure; SameSite=Lax`;
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
