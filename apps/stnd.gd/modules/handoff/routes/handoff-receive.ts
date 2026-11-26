/**
 * /handoff/receive — personal-domain side of the owner handoff.
 *
 * Verifies the commons' token (signature, expiry, bound to THIS host and THIS
 * garden's owner) and sets the `stnd_owner` hint cookie. See
 * models/ownerHandoff.ts for why this is a hint and not a session.
 */
import type { APIContext } from "astro";
import {
  OWNER_COOKIE,
  OWNER_COOKIE_TTL_S,
  handoffSecret,
  safeNextPath,
  signClaim,
  verifyClaim,
} from "@modules/core/models/ownerHandoff";

export const prerender = false;

export async function GET({ locals, url, cookies, redirect }: APIContext) {
  const root = (locals as any).root;
  const ownerId = root?.garden?.owner?.raw?.id;

  // Personal domains only; the commons has no owner to recognise.
  if (!root || !ownerId) return new Response("Not Found", { status: 404 });

  const secret = handoffSecret(root.env);
  if (!secret) return new Response("Service unavailable", { status: 503 });

  const host = url.hostname;
  const valid = await verifyClaim(url.searchParams.get("token"), secret, {
    purpose: "handoff",
    aud: host,
    sub: ownerId,
  });
  if (!valid) return new Response("Not Found", { status: 404 });

  cookies.set(
    OWNER_COOKIE,
    await signClaim(
      { sub: ownerId, aud: host, purpose: "owner" },
      OWNER_COOKIE_TTL_S,
      secret,
    ),
    {
      path: "/",
      httpOnly: true,
      secure: !import.meta.env.DEV,
      sameSite: "lax",
      maxAge: OWNER_COOKIE_TTL_S,
    },
  );

  return redirect(safeNextPath(url.searchParams.get("next")), 302);
}
