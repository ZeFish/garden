/**
 * Files that belong to password-protected notes.
 *
 * A file is "protected" when ANY of its owner's protected notes refers to it.
 * (Uploads are stored once per owner under a content hash, so one file can sit
 * in a protected note and a public one; attachment rows keep a single note, so
 * they cannot answer this — the notes' own text can.) A protected note is a
 * note whose frontmatter carries a `password` key: its value is the sentinel
 * (or, for notes saved before hashes existed, the word itself).
 *
 * Protected files are served only through a signed path (see notePassword.ts).
 * Any note that refers to one — protected or not — gets signed URLs when it is
 * rendered: a public note that shows the picture shows it to everyone, which
 * is what its author asked for; a protected note shows it only to people it
 * lets in, because it is not rendered for anyone else.
 */
import {
  gateSecret,
  parseSignedAssetPath,
  signAssetPath,
  verifyAssetSignature,
} from "./notePassword";

const TTL_MS = 10_000;
const cache = new Map<string, { at: number; names: Set<string> }>();

/** `/cdn/<owner>/attachments/<file>` in rendered HTML or markdown, not already signed. */
const CDN_KEY = /\/cdn\/(?!_s\/)([^/\s"'<>?#)]+\/attachments\/[^\s"'<>?#)]+)/g;
const ATTACHMENT_NAME = /\/attachments\/([^\s"'<>?#)]+)/g;

export function clearProtectedAssetCache() {
  cache.clear();
}

/** File names (`<hash>.<ext>`) referred to by this owner's protected notes. */
export async function protectedFileNames(db: any, ownerId: string): Promise<Set<string>> {
  const hit = cache.get(ownerId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.names;
  const names = new Set<string>();
  try {
    const { results } = await db
      .prepare(
        `SELECT content FROM notes
         WHERE owner_id = ? AND composted = 0 AND instr(frontmatter, '"password"') > 0`,
      )
      .bind(ownerId)
      .all();
    for (const row of results || []) {
      for (const m of String(row.content || "").matchAll(ATTACHMENT_NAME)) names.add(m[1]);
    }
  } catch (e) {
    // Images are cached at the edge, so a database blip is rare; failing open
    // here keeps the site's pictures up rather than taking every image down.
    console.warn("protectedFileNames failed:", e);
    return names;
  }
  cache.set(ownerId, { at: Date.now(), names });
  return names;
}

const ownerOf = (key: string) => key.split("/")[0];
const fileOf = (key: string) => key.split("/").pop() || "";

/** Replace every protected file URL in `html` by its signed path. */
export async function signProtectedAssets(html: string, root: { db?: any; env?: any }): Promise<string> {
  if (!html || !root?.db || !html.includes("/cdn/")) return html;
  const keys = new Set<string>();
  for (const m of html.matchAll(CDN_KEY)) keys.add(m[1]);
  if (!keys.size) return html;

  const secret = gateSecret(root.env);
  const signed = new Map<string, string>();
  for (const key of keys) {
    const names = await protectedFileNames(root.db, ownerOf(key));
    if (names.has(fileOf(key)) && secret) signed.set(key, await signAssetPath(secret, key));
  }
  if (!signed.size) return html;
  return html.replace(CDN_KEY, (whole, key) => signed.get(key) ?? whole);
}

export type AssetAccess = { allow: true; key: string; signed: boolean } | { allow: false };

/**
 * May /cdn/<path> be served? A signed path is checked and unwrapped; an
 * unsigned one is refused when the file belongs to a protected note.
 */
export async function decideAssetAccess(
  db: any,
  env: any,
  path: string,
  nowMs = Date.now(),
): Promise<AssetAccess> {
  const parsed = parseSignedAssetPath(path);
  if (parsed) {
    const ok = await verifyAssetSignature(gateSecret(env), parsed.key, parsed.exp, parsed.sig, nowMs);
    return ok ? { allow: true, key: parsed.key, signed: true } : { allow: false };
  }
  if (!path || path.startsWith("_")) return { allow: true, key: path, signed: false }; // refused by the route's own guard
  if (db && (await protectedFileNames(db, ownerOf(path))).has(fileOf(path))) return { allow: false };
  return { allow: true, key: path, signed: false };
}
