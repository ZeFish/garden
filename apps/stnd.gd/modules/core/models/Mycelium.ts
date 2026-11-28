import type Garden from "./Garden";
import type { Note } from "./Note";
import type Root from "./Root";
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
          `SELECT DISTINCT n.*, u.username, u.custom_domain, u.custom_domain_verified
           FROM edges e
           JOIN notes n ON e.source_id = n.nano_id
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE e.target_slug = ?
           AND (e.target_owner_id IS NULL OR e.target_owner_id = ?)
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR (u.tier != 'paid' OR u.tier IS NULL OR COALESCE(json_extract(u.settings, '$.profileDefaults."garden-mycelium"'), json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0)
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
          `SELECT n.*, u.username, u.custom_domain, u.custom_domain_verified
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.nano_id IN (${placeholders})
           AND n.composted = 0
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))
           AND (
             (n.owner_id = ? AND ? IS NOT NULL)
             OR (u.tier != 'paid' OR u.tier IS NULL OR COALESCE(json_extract(u.settings, '$.profileDefaults."garden-mycelium"'), json_extract(u.settings, '$.profileDefaults.mycelium'), 1) != 0)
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

  /**
   * Automatically generate semantic connections (links) inside a note in the background.
   */
  static async generateConnections(
    root: Root,
    noteId: string,
    content: string,
    vector?: number[],
  ): Promise<void> {
    const { db, vectorize, ai } = root;
    if (!db || !vectorize || !ai) {
      log.info("AI/Vectorize or DB not available, skipping semantic connections");
      return;
    }

    try {
      // 1. Delete any existing connections for this note first
      await db
        .prepare("DELETE FROM mycelial_grafts WHERE source_id = ?")
        .bind(noteId)
        .run();

      // 2. Fetch the note's embedding vector (in-memory or from Vectorize index)
      let noteVector = vector;
      if (!noteVector) {
        const vectors = await vectorize.getByIds([noteId]);
        noteVector = vectors?.[0]?.values;
      }

      if (!noteVector) {
        log.info("No vector found in index for note, skipping semantic connections", { noteId });
        return;
      }

      // 3. Query Vectorize for top 10 matches (potential candidates)
      const queryResult = await vectorize.query(noteVector, {
        topK: 11, // Limit 10 (excluding the note itself)
        returnMetadata: true,
      });

      if (!queryResult || !queryResult.matches) return;

      const candidateIds = queryResult.matches
        .filter((match: any) => match.id !== noteId)
        .map((match: any) => match.id);

      if (candidateIds.length === 0) return;

      // 4. Fetch details of candidates from D1
      const placeholders = candidateIds.map(() => "?").join(",");
      const result = await db
        .prepare(
          `SELECT n.nano_id, n.slug, n.title, n.owner_id, u.username, u.custom_domain, u.custom_domain_verified
           FROM notes n
           LEFT JOIN "user" u ON n.owner_id = u.id
           WHERE n.nano_id IN (${placeholders})
           AND n.composted = 0
           AND n.visibility = 'public'
           AND (n.expires_at IS NULL OR n.expires_at > datetime('now'))`
        )
        .bind(...candidateIds)
        .all();

      const candidates = result.results || [];
      if (candidates.length === 0) return;

      // 5. Interroger Cloudflare Workers AI pour trouver les phrases exactes dans le contenu de la note qui correspondent aux candidats
      const systemPrompt = `You are the Mycelium, the connecting intelligence of standard.garden.
You will be provided with a Note's text, and a list of Candidate target notes.

Your job is to identify exact phrases in the Note's text that represent or refer to the concepts in the Candidate target notes.

Candidates:
${candidates.map((c: any) => `- Title: "${c.title}", Slug: "${c.slug}", Owner: "${c.username || c.owner_id}", ID: "${c.nano_id}"`).join("\n")}

Rules:
1. The 'phrase' MUST exist exactly, word-for-word, case-sensitive, in the Note content.
2. Only match a phrase if it genuinely relates to the candidate note's concept.
3. If a candidate matches, return the exact phrase and its corresponding Candidate ID.
4. If no candidates match, return an empty array.
5. Return ONLY a valid JSON array of objects, with keys: "phrase" and "candidateId".
6. Do NOT return markdown code fences, do NOT explain, do NOT write markdown. Just the raw JSON.`;

      const userMessage = `Note Content:\n${content.slice(0, 8000)}`;

      let aiResult: any;
      try {
        aiResult = await ai.run("@cf/meta/llama-3.1-8b-instruct-fast", {
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage },
          ],
        });
      } catch (error: any) {
        log.error("Erreur de l'API Cloudflare AI lors de la création de connexions :", { error: error.message || error });
        return;
      }

      const rawText = (aiResult?.response || "").trim();
      const cleanedText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

      let parsedConnections: Array<{ phrase: string; candidateId: string }> = [];
      try {
        parsedConnections = JSON.parse(cleanedText);
      } catch {
        log.error("L'IA a retourné un JSON invalide pour les connexions :", cleanedText);
        return;
      }

      // 6. Store valid connections in SQLite
      for (const conn of parsedConnections) {
        // Validate exact match exists in the content
        if (!content.includes(conn.phrase)) {
          log.warn("Connected phrase not found exactly in content, skipping", { phrase: conn.phrase });
          continue;
        }

        const candidate = candidates.find((c: any) => c.nano_id === conn.candidateId);
        if (!candidate) continue;

        await db
          .prepare(
            `INSERT INTO mycelial_grafts (source_id, target_slug, target_owner_id, target_title, target_username, phrase)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(
            noteId,
            candidate.slug,
            candidate.owner_id,
            candidate.title,
            candidate.username || null,
            conn.phrase
          )
          .run();
      }

      log.info(`Generated ${parsedConnections.length} connections for note: ${noteId}`);
    } catch (e: any) {
      log.error("Mycelial connections failed:", { error: e.message, noteId });
    }
  }

  static readonly generateGrafts = Mycelium.generateConnections;
}
