/**
 * Full-Garden Offline HTML Archive Endpoint
 *
 * GET /api/export/garden-html
 * Packages all notes owned by the authenticated user into a portable,
 * zero-server HTML website ZIP (index + per-note pages + assets + search index).
 */

import { sanitizeFilename } from "@stnd/utils";
import { buildGardenOfflineZip } from "../html-builder.js";

/**
 * @param {object} context
 * @param {object} context.locals
 * @returns {Promise<Response>}
 */
export async function GET({ locals }) {
  const root = locals?.root;
  if (!root) {
    return new Response("Service temporarily unavailable", { status: 503 });
  }

  const user = root.user?.raw;
  if (!user || !user.isAuthenticated) {
    return new Response("Authentication required", { status: 401 });
  }

  const { Note } = await import("@modules/core/models/Note");

  const allNotes = [];
  let offset = 0;
  const batchSize = 100;
  while (allNotes.length < 500) {
    const { notes, hasMore } = await Note.browse(root, {
      ownerId: user.id,
      visibility: "all",
      limit: batchSize,
      offset,
    });
    allNotes.push(...notes);
    if (!hasMore || notes.length < batchSize) break;
    offset += batchSize;
  }

  if (allNotes.length === 0) {
    return new Response("No notes to export", { status: 404 });
  }

  const username = user.username || "garden";
  const defaultTheme = user.preferences?.theme || "garden";
  const zipBytes = await buildGardenOfflineZip(
    allNotes.map((n) => n.raw),
    {
      title: `${username}'s Garden`,
      username,
      defaultTheme,
    },
  );

  const localDate = new Date().toLocaleDateString("en-CA");
  const zipFilename = `${sanitizeFilename(username) || "garden"}-garden-html-${localDate}.zip`;

  return new Response(zipBytes, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${zipFilename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
