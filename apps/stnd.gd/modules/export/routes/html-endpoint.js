/**
 * Standalone HTML Download Endpoint
 *
 * Injected via export module routes.
 * Serves any readable note as a self-contained offline `.html` document
 * with Standard typography and the note's theme/tokens embedded.
 */

import { buildNoteStandaloneHtml } from "../html-builder.js";

/**
 * @param {object} context
 * @param {Request} context.request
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

  const { Note } = await import("@modules/core/models/Note");
  const note = await Note.load(root, notePath);
  if (!note) {
    return new Response("Note not found", { status: 404 });
  }

  const { mayReadNote } = await import("@modules/core/models/noteAccess");
  if (!(await mayReadNote(root, note, request))) {
    return new Response("Note not found", { status: 404 });
  }

  if (note.raw._designDefaults === undefined && note.raw.owner_settings) {
    const cached = Note._cachedProfileDefaults?.(note.raw.owner_settings);
    if (cached) note.raw._designDefaults = cached;
  }

  const { html, filename } = await buildNoteStandaloneHtml(note.raw);

  const url = request?.url
    ? new URL(request.url, "https://standard.garden")
    : null;
  const isPreview = url?.searchParams.get("preview") === "1";

  const cacheControl =
    note.raw.visibility === "private" || note.isPasswordProtected
      ? "private, no-store"
      : "public, max-age=300";

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": isPreview
        ? `inline; filename="${filename}"`
        : `attachment; filename="${filename}"`,
      "Cache-Control": cacheControl,
    },
  });
}
