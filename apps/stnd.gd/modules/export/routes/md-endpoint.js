/**
 * Markdown Download Endpoint
 *
 * Injected via roots.routes from the export spore.
 * Serves markdown (or plain text) as an attachment for both /md suffix and .md/.txt extensions.
 */

import { sanitizeFilename } from "@stnd/utils/filename";

/**
 * @param {Request} request
 * @param {object} context
 * @param {object} context.locals
 * @param {object} context.params
 * @returns {Promise<Response>}
 */
export async function GET({ request, locals, params }) {
  const root = locals?.root;
  if (!root) {
    return new Response("Service temporarily unavailable", { status: 503 });
  }

  const slugParam = params?.slug;
  if (!slugParam) {
    return new Response("Not found", { status: 404 });
  }

  const notePath = Array.isArray(slugParam) ? slugParam.join("/") : slugParam;

  // Authorization + fetch handled by Note.load (returns null if unauthorized or missing)
  const { Note } = await import("@modules/core/models/Note");
  const note = await Note.load(root, notePath);
  if (!note) {
    return new Response("Note not found", { status: 404 });
  }

  // A password-protected note is only readable by its owner or by someone who
  // has unlocked it; to everyone else it does not exist here.
  const { mayReadNote } = await import("@modules/core/models/noteAccess");
  if (!(await mayReadNote(root, note, request))) {
    return new Response("Note not found", { status: 404 });
  }

  const cacheControl =
    note.raw.visibility === "private" || note.isPasswordProtected
      ? "private, no-store"
      : "public, max-age=300";

  const isTxt = request?.url?.toLowerCase().endsWith(".txt");
  const ext = isTxt ? "txt" : "md";
  const mime = isTxt
    ? "text/plain; charset=utf-8"
    : "text/markdown; charset=utf-8";

  const baseName =
    note.raw.title?.trim() ||
    note.raw.slug ||
    note.raw.nano_id ||
    notePath.split("/").pop() ||
    "note";
  const filename = `${sanitizeFilename(baseName) || "note"}.${ext}`;

  const content = note.raw.content || "";

  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": cacheControl,
    },
  });
}
