import type Garden from "./Garden";
import type { Note } from "./Note";
import Log from "@stnd/log";

const log = Log({ scope: "Mycelium" }) as any;

export interface ConnectionOptions {
  limit?: number;
  includeBacklinks?: boolean;
  includeRelated?: boolean;
}

/**
 * MYCELIUM - The Network Service
 *
 * Handles connections between nodes in the garden.
 * - Backlinks (SQL)
 * - Related Notes (Vector/AI)
 */
export class Mycelium {
  /**
   * Find all connections (backlinks + related) for a note
   */
  static async connections(
    garden: Garden,
    noteId: string,
    options: ConnectionOptions = {},
  ): Promise<Note[]> {
    const {
      limit = 10,
      includeBacklinks = true,
      includeRelated = true,
    } = options;

    log.info("   Find:       ", { noteId, limit });

    const connections: Note[] = [];

    try {
      if (includeBacklinks) {
        const backlinks = await Mycelium.getBacklinks(garden, noteId);
        connections.push(...backlinks);
      }

      if (includeRelated && garden.root.vectorize && garden.root.ai) {
        const related = await Mycelium.getRelatedByEmbedding(
          garden,
          noteId,
          limit,
        );
        connections.push(...related);
      }

      const uniqueConnections = Array.from(
        new Map(connections.map((note) => [note.raw.nano_id, note])).values(),
      );

      return uniqueConnections.slice(0, limit);
    } catch (error: any) {
      log.error("Connection discovery failed", {
        error: error.message,
        noteId,
      });
      return [];
    }
  }

  /**
   * Get backlinks for a note
   */
  static async getBacklinks(garden: Garden, noteId: string): Promise<Note[]> {
    try {
      const targetRow = await garden.root.db
        .prepare("SELECT slug, owner_id FROM notes WHERE nano_id = ?")
        .bind(noteId)
        .first();

      if (!targetRow) {
        log.warn("Target note not found for backlinks", { noteId });
        return [];
      }

      // @ts-ignore
      const targetSlug = targetRow.slug;
      // @ts-ignore
      const targetOwnerId = targetRow.owner_id;

      const ownerId = garden.owner?.raw?.id ?? null;
      const backlinksResult = await garden.root.db
        .prepare(
          `SELECT DISTINCT n.*, u.username
           FROM edges e
           JOIN notes n ON e.source_id = n.nano_id
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE e.target_slug = ?
           AND (e.target_owner_id IS NULL OR e.target_owner_id = ?)
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR NOT (u.tier = 'paid' AND json_extract(u.settings, '$.profileDefaults.mycelium') = false)
           )
           ORDER BY n.created_at DESC`,
        )
        .bind(targetSlug, targetOwnerId, ownerId, ownerId)
        .all();

      const { Note: NoteModel } = await import("./Note");
      return (backlinksResult.results || []).map(
        (row: any) => new NoteModel(garden.root, row),
      );
    } catch (error: any) {
      log.error("Backlink fetch failed", {
        error: error.message,
        noteId,
      });
      return [];
    }
  }

  /**
   * Get related notes by vector embedding
   */
  static async getRelatedByEmbedding(
    garden: Garden,
    noteId: string,
    limit: number = 5,
  ): Promise<Note[]> {
    if (!garden.root.vectorize || !garden.root.ai) {
      log.info("AI/Vectorize not available, skipping semantic search");
      return [];
    }

    try {
      // First, try to get the vector for this note
      // @ts-ignore
      const vectors = await garden.root.vectorize.getByIds([noteId]);
      const noteVector = vectors?.[0]?.values;

      if (!noteVector) {
        log.info(
          "No vector found in index for note, skipping semantic search",
          { noteId },
        );
        return [];
      }

      // @ts-ignore
      const queryResult = await garden.root.vectorize.query(noteVector, {
        topK: limit + 1,
        returnMetadata: true,
      });

      if (!queryResult || !queryResult.matches) {
        return [];
      }

      const relatedIds = queryResult.matches
        .filter((match: any) => match.id !== noteId)
        .map((match: any) => match.id)
        .slice(0, limit);

      if (relatedIds.length === 0) {
        return [];
      }

      const placeholders = relatedIds.map(() => "?").join(",");
      const ownerId = garden.owner?.raw?.id ?? null;
      const result = await garden.root.db
        .prepare(
          `SELECT n.*, u.username
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.nano_id IN (${placeholders})
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR NOT (u.tier = 'paid' AND json_extract(u.settings, '$.profileDefaults.mycelium') = false)
           )`,
        )
        .bind(...relatedIds, ownerId, ownerId)
        .all();

      const { Note: NoteModel } = await import("./Note");
      return (result.results || []).map(
        (row: any) => new NoteModel(garden.root, row),
      );
    } catch (error: any) {
      // If Vectorize binding is not available locally, log as debug to avoid noisy errors.
      if (
        error &&
        error.message === "Binding VECTORIZE needs to be run remotely"
      ) {
        log.warn("Only available remotely");
        return [];
      }
      log.error("Semantic search failed", { error: error.message, noteId });
      return [];
    }
  }
}
