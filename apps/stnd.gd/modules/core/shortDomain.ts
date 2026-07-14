/**
 * Single source of truth for the garden's short-link domain — imported by
 * both client and server code, so every "copy short link" / share surface
 * and the Note model's `url.share` field stay in sync automatically.
 *
 * stnd.gd's Cloudflare redirect (Bulk Redirect, subpath matching + preserve
 * path suffix) was fixed 2026-07-14 — verified stnd.gd/{id} now 301s to
 * standard.garden/{id} with the path intact. To retire the short-link
 * feature again, flip this back to "standard.garden" — no other file needs
 * to change.
 */
export const SHORT_DOMAIN = "stnd.gd";
