import Author from "../Author";
import { SHORT_DOMAIN } from "../../shortDomain";
import {
  sanitizeCssColor,
  sanitizeCssFontFamily,
  sanitizeCssNumber,
  sanitizeCssValue,
} from "@stnd/utils";
import {
  TOKEN_MAP_RAW,
  TOKEN_MAP_QUOTED,
  RAW_SANITIZER_MAP,
  QUOTED_TOKEN_SET,
} from "@stnd/utils/theme-tokens";

export const RE_FRONTMATTER =
  /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
export const RE_H1 = /^# [^\n]/gm;
export const RE_LINK = /\[.+?\]\(.+?\)/;
export const RE_WIKILINK = /\[\[.+?\]\]/;

export const SENSITIVE_FM_KEYS = new Set(["password"]);

export function computeNoteMetadata(raw: any): void {
  const {
    nano_id: nanoId,
    owner_id: ownerId,
    username,
    slug,
    expires_at,
    custom_domain,
    custom_domain_verified,
  } = raw;

  const isAnonymous = !ownerId || ownerId === Author.ANONYMOUS_ID;

  // 1. Canonical URL — relative, always "/@username"-prefixed (or
  // "/a"-prefixed). Deliberately viewer-origin-agnostic: this is used as
  // a same-origin relative link, and "/@username/slug" resolves
  // correctly no matter which domain served the current page.
  const urlPrefix = isAnonymous
    ? "/a"
    : username
      ? `/@${username.replace("@", "")}`
      : `/@${ownerId}`;

  // Use the slug even when it's "" — that's the root note (@user), whose
  // canonical IS the profile URL (urlPrefix). `?? nanoId` only fills in when
  // slug is genuinely absent (undefined), not for the empty root slug.
  const identifier = isAnonymous ? nanoId : slug ?? nanoId;
  const path = identifier ? `${urlPrefix}/${identifier}` : urlPrefix;

  // 2. Short, Canonical, Share and Absolute URLs
  const absoluteBase = Author.getPublicBaseUrl({
    custom_domain,
    custom_domain_verified,
  });
  // The absolute/share path drops "/@username" when the author has a
  // verified custom domain — their root serves notes directly, and the
  // domain itself already disambiguates ownership (unlike the relative
  // `path` above, which must stay origin-agnostic).
  const isPersonalDomain = Author.isNotePersonalToOwnDomain({
    custom_domain,
    custom_domain_verified,
  });
  const absolutePath = isPersonalDomain
    ? identifier
      ? `/${identifier}`
      : "/"
    : path;
  raw.url = {
    short: nanoId ? `/${nanoId}` : path,
    canonical: path,
    share: nanoId
      ? `https://${SHORT_DOMAIN}/${nanoId}`
      : `${absoluteBase}${absolutePath}`,
    absolute: `${absoluteBase}${absolutePath}`,
  };

  // 3. Expiry
  if (expires_at) {
    const expiration = new Date(expires_at);
    const diffMs = expiration.getTime() - Date.now();
    raw.daysRemaining = Math.max(
      0,
      Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
    );
  }

  // 4. Default Author Sync
  if (!raw.author) {
    raw.author = {
      id: ownerId || "1",
      username: username || (isAnonymous ? "anonymous" : `user-${ownerId}`),
      custom_domain,
      custom_domain_verified,
      createdAt: raw.created_at || new Date().toISOString(),
      updatedAt: raw.updated_at || new Date().toISOString(),
    };
  }

  // 5. Hydrate Frontmatter
  if (typeof raw.frontmatter === "string") {
    try {
      raw.frontmatter = JSON.parse(raw.frontmatter as string);
    } catch {
      raw.frontmatter = {};
    }
  }
}

export function calculateContentScore(content: string, title: string): number {
  if (!content) return 0;
  let score = 10;
  const cleanContent = content.replace(RE_FRONTMATTER, "").trim();
  if (!cleanContent) return 0;

  const length = cleanContent.length;
  if (length < 50) score += 0;
  else if (length < 200) score += 8;
  else if (length < 500) score += 16;
  else if (length < 1500) score += 24;
  else score += 30;

  const h1Count = (cleanContent.match(RE_H1) || []).length;
  if (h1Count > 0) score += 5;

  if (RE_LINK.test(cleanContent)) score += 4;
  if (RE_WIKILINK.test(cleanContent)) score += 4;

  if (title && title.length > 5 && !title.includes("Untitled")) {
    score += 10;
  }

  return Math.min(100, score);
}

/** Sanitize a value based on the token type */
export function sanitizeThemeToken(
  value: unknown,
  canonicalKey: string,
): string | null {
  if (value == null || value === "") return null;

  if (QUOTED_TOKEN_SET.has(canonicalKey)) {
    return sanitizeCssFontFamily(String(value));
  }

  const sanitizer = RAW_SANITIZER_MAP.get(canonicalKey);
  switch (sanitizer) {
    case "color":
      return sanitizeCssColor(String(value));
    case "number":
      return sanitizeCssNumber(value as string | number);
    case "value":
      return sanitizeCssValue(value as string | number);
    default:
      return null;
  }
}

/**
 * Resolve a note's slug from frontmatter — `permalink` wins over `slug`,
 * both with surrounding slashes stripped (mirrors the vault loader's
 * resolveSlug). `permalink: "/"` -> "" — the author's root note (@user).
 * Returns `fallback` when neither key is present. The single source of slug
 * resolution so the publish route and Note.create never diverge.
 *
 * The root note is reached ONLY by a value made of slashes (`/`). A blank
 * value (`permalink: ""`, a template left unfilled) is "no permalink", never
 * the root: it would otherwise overwrite the author's home page. A blank
 * `permalink` also yields to a real `slug`.
 */
export function resolveFrontmatterSlug(
  frontmatter: any,
  fallback?: string,
): string | undefined {
  for (const v of [frontmatter?.permalink, frontmatter?.slug]) {
    if (v == null) continue;
    const raw = String(v).trim();
    if (raw === "") continue;
    return raw.replace(/^\/+|\/+$/g, "");
  }
  return fallback;
}

/**
 * Why a slug cannot be an address, or null when it can. The empty slug is the
 * root note and is valid. Only what breaks a URL or climbs out of the author's
 * space is refused: `..`, empty inner segments (`a//b`), `? # % \\` and control
 * characters. Checked only when a slug is first written or changed, so a note
 * already online under an older, looser address keeps working.
 */
export function slugProblem(slug: string): string | null {
  if (slug === "") return null;
  if (/[\u0000-\u001f\u007f]/.test(slug)) return "contains a control character";
  if (/[?#%\\]/.test(slug)) return "contains one of ? # % \\";
  const segments = slug.split("/");
  if (segments.some((seg) => seg === "")) return "has an empty segment (a//b)";
  if (segments.some((seg) => seg === "." || seg === "..")) return 'has a "." or ".." segment';
  return null;
}

export function buildNoteInlineStyle(
  frontmatter: Record<string, any> | undefined,
  designDefaults: Record<string, unknown> | undefined,
): string {
  // Author garden-wide design defaults (from the profile note) cascade UNDER
  // this note's own frontmatter — the note wins per-key. `_designDefaults` is
  // populated by render(); empty in card / pre-render contexts.
  const own = frontmatter || {};
  const hasExplicitTheme = own.theme && own.theme !== "";
  const fm = {
    ...(hasExplicitTheme ? {} : designDefaults || {}),
    ...own,
  };
  const seen = new Set<string>();
  const parts: string[] = [];

  const emit = (canonicalKey: string, rawValue: unknown) => {
    if (seen.has(canonicalKey)) return;
    const safe = sanitizeThemeToken(rawValue, canonicalKey);
    if (!safe) return;

    if (QUOTED_TOKEN_SET.has(canonicalKey)) {
      const clean = String(safe).replace(/^["']|["']$/g, "");
      parts.push(`--${canonicalKey}: "${clean}"`);
    } else {
      parts.push(`--${canonicalKey}: ${safe}`);
    }
    seen.add(canonicalKey);
  };

  for (const [key] of TOKEN_MAP_RAW) {
    emit(key, fm[key]);
  }
  for (const key of TOKEN_MAP_QUOTED) {
    emit(key, fm[key]);
  }

  return parts.join("; ");
}

/** Return a shallow copy of `fm` with sensitive keys removed. */
export function stripSensitiveFrontmatter(
  fm: Record<string, any> | undefined,
): Record<string, any> | undefined {
  if (!fm) return fm;
  let hasSensitive = false;
  for (const key of SENSITIVE_FM_KEYS) {
    if (key in fm) {
      hasSensitive = true;
      break;
    }
  }
  if (!hasSensitive) return fm;
  const clean = { ...fm };
  for (const key of SENSITIVE_FM_KEYS) delete clean[key];
  return clean;
}
