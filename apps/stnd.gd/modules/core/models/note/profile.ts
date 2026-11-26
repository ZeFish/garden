import type Root from "../Root";
import Log from "@stnd/log";

const noteLog = Log({ scope: "Note" }) as any;

/**
 * Read garden-wide design defaults from a joined owner `settings` JSON string
 * (the cache written by syncProfileDefaultsCache at root-note save). Returns
 * the object when the `profileDefaults` key exists — even `{}`, meaning "no
 * defaults, but the cache IS warm" — and null when absent, so the caller
 * knows to fall back to a live profile-note read.
 */
export function cachedProfileDefaults(
  ownerSettings: unknown,
): Record<string, unknown> | null {
  if (typeof ownerSettings !== "string" || !ownerSettings) return null;
  try {
    const parsed = JSON.parse(ownerSettings);
    const d = parsed?.profileDefaults;
    return d && typeof d === "object" ? (d as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Pull the concatenated ```css fenced block(s) out of a profile note body —
 * that CSS becomes the author's garden CSS (`user.custom_css`). Returns "" when
 * there's no content or no css block (which clears any previously stored CSS).
 */
export function extractProfileCss(content?: string): string {
  if (!content) return "";
  const blocks = [
    ...content.matchAll(/```css\b[^\n]*\n([\s\S]*?)```/gi),
  ].map((m) => m[1]);
  return blocks.join("\n").trim();
}

/**
 * Keep the owner's derived caches in sync when their root note (slug "") is
 * saved, moved, or removed:
 *   1. design defaults -> `user.settings.profileDefaults` (read at render by
 *      cachedProfileDefaults instead of loading the profile note each time);
 *   2. garden CSS -> the ```css block(s) in the profile note body are stored in
 *      `user.custom_css`, served by /api/users/:id/custom.css, and injected by
 *      Base ONLY on an isolated origin (custom domain / subdomain) — file-over-
 *      app "CSS Zen Garden", safe because the CSS only reaches the owner's own
 *      origin.
 * No-op unless the old OR new slug is the root.
 */
export async function syncProfileDefaultsCache(
  root: Root,
  ownerId: string | null | undefined,
  oldSlug: string | null,
  newSlug: string,
  frontmatter: any,
  content?: string,
): Promise<void> {
  if (!ownerId) return;
  const wasRoot = oldSlug === "";
  const isRoot = newSlug === "";
  if (!wasRoot && !isRoot) return;
  try {
    let defaults: Record<string, unknown> = {};
    let css = "";
    if (isRoot) {
      const { extractDesignDefaults } = await import(
        "@stnd/utils/profile-schema"
      );
      defaults = extractDesignDefaults(frontmatter) || {};
      css = extractProfileCss(content);
    }
    const Author = (await import("../Author")).default;
    const author = await Author.findById(root, ownerId);
    if (author) {
      await author.setSetting("profileDefaults", defaults);
      await author.setCustomCss(css);
    }
  } catch (e: any) {
    noteLog.warn("Failed to sync profile note caches", {
      ownerId,
      error: e?.message,
    });
  }
}
