import { gateCookieName, gateSecret, verifyGateToken } from "./notePassword";

/** Read one cookie from a request's `Cookie` header. */
export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/**
 * May this visitor read the note's content? Yes when it is not protected, when
 * they own it, or when they have unlocked it (a signed cookie, bound to this
 * one note). Every route that serves a note's text — the page, the raw view,
 * the markdown download — asks this before it answers.
 */
export async function mayReadNote(root: any, note: any, request: Request): Promise<boolean> {
  if (!note?.isPasswordProtected) return true;
  const me = root?.user?.raw;
  if (me?.isAuthenticated && me.id === note.raw?.owner_id) return true;
  const id = note.raw?.nano_id;
  return verifyGateToken(gateSecret(root?.env), id, readCookie(request, gateCookieName(id)));
}
