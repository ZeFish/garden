/**
 * Client URL helpers (browser-only, no Note model dependency)
 *
 * Moved out of the Compass/Launcher folio * Location: folios/core/client/urls.tso browser-only
 * utilities live with other client concerns and are available to any client
 * island without pulling folio code.
 *
 * Keep client bundles light by isolating window/path parsing here.
 */

import { SHORT_DOMAIN } from "@modules/core/shortDomain";

function getPathParts(): string[] {
  if (typeof window === "undefined") return [];
  return window.location.pathname
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean);
}

/**
 * Returns the current note identifier slug used by server actions.
 * - @username/slug
 * - a/nano_id
 * - nano_id or slug at root
 */
export function getCurrentSlug(): string | null {
  if (typeof window === "undefined") return null;
  const parts = getPathParts();
  if (parts.length === 0) return null;

  if (parts[0].startsWith("@")) {
    if (parts.length === 1) return null; // profile root, no note
    return `${parts[0]}/${parts.slice(1).join("/")}`;
  }

  if (parts[0] === "a" && parts[1]) {
    return `a/${parts[1]}`;
  }

  const identifier = parts[1] || parts[0];
  return identifier || null;
}

/**
 * Returns the writer URL for the current note, or null if none.
 * Examples:
 *  - /@user/slug   -> /writer/@user/slug
 *  - /a/abc123     -> /writer/a/abc123
 *  - /slug         -> /writer/slug
 */
export function getCurrentWriterPath(): string | null {
  if (typeof window === "undefined") return null;
  const parts = getPathParts();
  if (parts.length === 0) return null;

  if (parts[0] === "writer") return `/${parts.join("/")}`;

  if (parts[0].startsWith("@")) {
    if (parts.length === 1) return null; // profile root, no note
    return `/writer/${parts[0]}/${parts.slice(1).join("/")}`;
  }

  if (parts[0] === "a" && parts[1]) {
    return `/writer/a/${parts[1]}`;
  }

  const identifier = parts[1] || parts[0];
  return identifier ? `/writer/${identifier}` : null;
}

/**
 * Returns the short URL (SHORT_DOMAIN/<id>) when the last path segment is a
 * nano_id-like token, otherwise returns the full current URL.
 */
export function getCurrentShortUrl(): string {
  if (typeof window === "undefined") return "";
  const noteId = document.body?.dataset?.noteId;
  if (noteId && /^[a-zA-Z0-9_-]+$/.test(noteId)) {
    return `https://${SHORT_DOMAIN}/${noteId}`;
  }
  const parts = getPathParts();
  const last = parts[parts.length - 1];
  if (last && /^[a-zA-Z0-9]{7}$/.test(last)) {
    return `https://${SHORT_DOMAIN}/${last}`;
  }
  return window.location.href;
}

/**
 * Lightweight check to see if the current page looks like a note page.
 * Excludes known system routes and paths with file extensions.
 */
export function isLikelyNotePage(): boolean {
  if (typeof window === "undefined") return false;
  const parts = getPathParts();
  if (!parts.length) return false;

  const systemPages = new Set([
    "press",
    "login",
    "mycelium",
    "daily",
    "random",
    "standard",
    "u",
    "api",
    "404",
    "writer",
  ]);

  const hasExtension = window.location.pathname.includes(".");
  return !hasExtension && !systemPages.has(parts[0]);
}

/**
 * Lightweight client-side URL builder for notes.
 * Mirrors server routing without importing the heavy Note model.
 * Deliberately relative — used for same-origin client-side navigation
 * (SPA router / window.location). Do NOT make this absolute: it would
 * force a full cross-origin reload when a note's canonical domain differs
 * from the current page's. For a cross-author, domain-aware canonical URL,
 * see Author.getNoteUrl in apps/stnd.gd/modules/core/models/Author.ts
 * (server-side only — that model isn't available in this client bundle).
 */
export function noteToUrl(note: any): string {
  if (!note) return "/";
  const raw = note.raw || note;
  const nanoId = raw.nano_id;
  const ownerId = raw.owner_id;
  const username = raw.username;
  const slug = raw.slug;

  const isAnonymous = !ownerId || ownerId === 1;
  const prefix = isAnonymous
    ? "/a"
    : username
      ? `/@${username}`
      : `/@${ownerId}`;
  const identifier = isAnonymous ? nanoId : slug || nanoId;
  return identifier ? `${prefix}/${identifier}` : prefix;
}

export default {
  getCurrentSlug,
  getCurrentWriterPath,
  getCurrentShortUrl,
  isLikelyNotePage,
  noteToUrl,
};
