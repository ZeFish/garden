/**
 * /handoff/forget — drop the owner hint on this browser (the personal-domain
 * counterpart of ::logout; the commons session is untouched).
 */
import type { APIContext } from "astro";
import { OWNER_COOKIE } from "@modules/core/models/ownerHandoff";

export const prerender = false;

export async function GET({ cookies, redirect }: APIContext) {
  cookies.delete(OWNER_COOKIE, { path: "/" });
  return redirect("/", 302);
}
