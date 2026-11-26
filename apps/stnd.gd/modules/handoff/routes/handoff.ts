/**
 * /handoff — commons side of the owner handoff (see models/ownerHandoff.ts).
 *
 * A logged-in gardener arrives from their own domain; if — and only if — that
 * host is a garden they own, send them back with a 60-second token bound to it.
 *
 * `to` is caller-supplied, so it is never trusted on its own: Garden's own
 * host→author resolution has to map it to a real garden, and a token is minted
 * only when that garden belongs to the logged-in user. An unknown or unverified
 * host gets a 404; a reader who isn't the owner is sent back without a token.
 */
import type { APIContext } from "astro";
import Garden from "@modules/core/models/Garden";
import {
  HANDOFF_TTL_S,
  handoffSecret,
  originForHost,
  safeNextPath,
  signClaim,
} from "@modules/core/models/ownerHandoff";

export const prerender = false;

const HOST_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export async function GET({ locals, url, redirect }: APIContext) {
  const root = (locals as any).root;
  if (!root) return new Response("Service unavailable", { status: 503 });

  // Commons only: a personal domain never issues tokens.
  if (root.garden?.isPersonal) return new Response("Not Found", { status: 404 });

  const to = (url.searchParams.get("to") || "").toLowerCase().trim();
  const next = safeNextPath(url.searchParams.get("next"));
  if (!HOST_RE.test(to)) return new Response("Not Found", { status: 404 });

  // Not logged in here yet: open the login prompt, and pass this very request
  // along as `then` — the client resumes it right after sign-in, so the owner
  // lands back on the page they left (see client/handoff-return.js).
  if (!root.user?.raw?.isAuthenticated) {
    const then = encodeURIComponent(url.pathname + url.search);
    return redirect(`/?cmd=::login&then=${then}`, 302);
  }

  // `to` must be a real garden (verified custom domain or a user's subdomain);
  // anything else is not ours to redirect to.
  const author = await Garden.authorForHost(root, to);
  if (!author) return new Response("Not Found", { status: 404 });

  // A logged-in reader who isn't this garden's owner (they followed ::login on
  // someone else's site): nothing to recognise — send them back, no token.
  if (author.raw.id !== root.user.raw.id) {
    return redirect(new URL(next, originForHost(to, url)).toString(), 302);
  }

  const secret = handoffSecret(root.env);
  if (!secret) return new Response("Service unavailable", { status: 503 });

  const token = await signClaim(
    { sub: author.raw.id, aud: to, purpose: "handoff" },
    HANDOFF_TTL_S,
    secret,
  );

  const back = new URL("/handoff/receive", originForHost(to, url));
  back.searchParams.set("token", token);
  back.searchParams.set("next", next);
  return redirect(back.toString(), 302);
}
