/**
 * GET /api/admin/assets
 *
 * Admin only. A READ-ONLY report on the bucket: how many files, how many are
 * still mentioned by a note, and how many nothing points to (the "ghost files").
 * It deletes nothing.
 *
 *   Headers: { "x-api-key": "sg_…" }   (or an admin session)
 */
import Author from "@modules/core/models/Author";
import { analyzeAssets, referencedFileNames, referencedKeys } from "@modules/core/models/assetAudit";

export const prerender = false;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export async function GET({ request, locals }: any) {
  const root = locals?.root;
  if (!root?.db || !root?.bucket) return json({ error: "Service unavailable" }, 503);

  let me: { id: string; role?: string } | null = null;
  const apiKey = request.headers.get("x-api-key");
  if (apiKey) me = await Author.resolveApiKey(root.db, apiKey);
  else if (root.user?.raw?.isAuthenticated) me = root.user.raw;
  if (!me) return json({ error: "Authentication required" }, 401);
  const row = await root.db.prepare('SELECT role FROM "user" WHERE id = ?').bind(me.id).first();
  if (row?.role !== "admin") return json({ error: "Admin only" }, 403);

  // Every object in the bucket (1,000 per page).
  const objects: Array<{ key: string; size: number; uploaded: Date }> = [];
  let cursor: string | undefined;
  do {
    const page: any = await root.bucket.list({ cursor, limit: 1000 });
    for (const o of page.objects || []) objects.push({ key: o.key, size: o.size, uploaded: o.uploaded });
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  // Everything that can mention a file: all notes (live or composted), their
  // frontmatter, and the attachment rows. The safe side: when in doubt, in use.
  const notes = await root.db.prepare("SELECT nano_id, content, frontmatter FROM notes").all();
  const rows = await root.db.prepare("SELECT id FROM attachments").all();
  const texts: string[] = [];
  const noteIds = new Set<string>();
  for (const n of notes.results || []) {
    noteIds.add(n.nano_id);
    texts.push(n.content, n.frontmatter);
  }
  const referenced = referencedFileNames(texts);
  const keys = referencedKeys(texts);
  for (const r of rows.results || []) {
    const name = String(r.id || "").split("/").pop();
    if (name) referenced.add(name);
    if (r.id) keys.add(String(r.id));
  }

  return json({
    generatedAt: new Date().toISOString(),
    notes: noteIds.size,
    report: analyzeAssets({ objects, referenced, referencedKeys: keys, noteIds }),
  });
}
